import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import {
  LayoutDashboard, Utensils, ChefHat, Wallet, Settings, LogOut, Plus, Minus,
  Trash2, Search, Send, Check, Clock3, CircleDollarSign, Users, Pencil, X,
  Menu as MenuIcon, RefreshCw, ReceiptText, ChevronRight, PackagePlus
} from "lucide-react";
import "./style.css";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const restaurantId = import.meta.env.VITE_RESTAURANT_ID;
const supabase = createClient(supabaseUrl || "", supabaseKey || "");
const money = n => new Intl.NumberFormat("it-IT", {style:"currency",currency:"EUR"}).format(Number(n || 0));
const roleNames = {admin:"Amministratore",cashier:"Cassa",waiter:"Cameriere",kitchen:"Cucina"};

function App() {
  const [session,setSession] = useState(null);
  const [profile,setProfile] = useState(null);
  const [authLoading,setAuthLoading] = useState(true);
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [displayName,setDisplayName] = useState("");
  const [requestedRole,setRequestedRole] = useState("waiter");
  const [authMode,setAuthMode] = useState("login");
  const [authError,setAuthError] = useState("");
  const [notice,setNotice] = useState("");
  const [active,setActive] = useState("tables");
  const [tables,setTables] = useState([]);
  const [categories,setCategories] = useState([]);
  const [products,setProducts] = useState([]);
  const [orders,setOrders] = useState([]);
  const [items,setItems] = useState([]);
  const [payments,setPayments] = useState([]);
  const [selectedTable,setSelectedTable] = useState(null);
  const [selectedOrder,setSelectedOrder] = useState(null);
  const [cart,setCart] = useState([]);
  const [category,setCategory] = useState("all");
  const [search,setSearch] = useState("");
  const [loading,setLoading] = useState(false);
  const [modal,setModal] = useState(null);
  const [draft,setDraft] = useState({});

  useEffect(()=>{
    supabase.auth.getSession().then(({data})=>setSession(data.session));
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,s)=>setSession(s));
    return ()=>subscription.unsubscribe();
  },[]);

  useEffect(()=>{
    let alive=true;
    async function loadProfile(){
      setAuthLoading(true);
      if(!session){setProfile(null);setAuthLoading(false);return;}
      const {data,error}=await supabase.from("profiles").select("*").eq("id",session.user.id).maybeSingle();
      if(alive){setProfile(data||null);setAuthError(error?.message||"");if(!data){setDisplayName(session.user.user_metadata?.display_name||session.user.email?.split("@")[0]||"");setRequestedRole(session.user.user_metadata?.requested_role||"waiter");}setAuthLoading(false);}
    }
    loadProfile();
    return ()=>{alive=false;};
  },[session]);

  const refresh = async () => {
    if(!profile) return;
    setLoading(true);
    const [t,c,p,o,i,pay] = await Promise.all([
      supabase.from("dining_tables").select("*").eq("restaurant_id",restaurantId).eq("is_active",true).order("table_number"),
      supabase.from("menu_categories").select("*").eq("restaurant_id",restaurantId).eq("is_active",true).order("sort_order"),
      supabase.from("menu_items").select("*").eq("restaurant_id",restaurantId).eq("is_active",true).order("sort_order"),
      supabase.from("orders").select("*").eq("restaurant_id",restaurantId).in("status",["open","in_kitchen","ready","served"]).order("opened_at"),
      supabase.from("order_items").select("*").eq("restaurant_id",restaurantId).order("created_at"),
      supabase.from("payments").select("*").eq("restaurant_id",restaurantId).order("paid_at")
    ]);
    const errors=[t,c,p,o,i,pay].filter(x=>x.error);
    if(errors.length) setNotice(errors[0].error.message);
    setTables(t.data||[]);setCategories(c.data||[]);setProducts(p.data||[]);
    setOrders(o.data||[]);setItems(i.data||[]);setPayments(pay.data||[]);
    setLoading(false);
  };

  useEffect(()=>{if(profile)setActive(profile.role==="kitchen"?"kitchen":"tables");},[profile]);

  useEffect(()=>{refresh();},[profile]);
  useEffect(()=>{
    if(!profile) return;
    const channel=supabase.channel("impastodesk-live")
      .on("postgres_changes",{event:"*",schema:"public",table:"orders"},refresh)
      .on("postgres_changes",{event:"*",schema:"public",table:"order_items"},refresh)
      .on("postgres_changes",{event:"*",schema:"public",table:"menu_items"},refresh)
      .on("postgres_changes",{event:"*",schema:"public",table:"menu_categories"},refresh)
      .subscribe();
    return ()=>{supabase.removeChannel(channel);};
  },[profile]);

  const activeOrders=orders.filter(o=>o.status!=="closed"&&o.status!=="cancelled");
  const orderForTable = tableId => activeOrders.find(o=>o.table_id===tableId);
  const currentOrder = selectedOrder ? orders.find(o=>o.id===selectedOrder) : (selectedTable ? orderForTable(selectedTable.id) : null);
  const currentItems = currentOrder ? items.filter(i=>i.order_id===currentOrder.id && i.kitchen_status!=="cancelled") : [];
  const total = currentItems.reduce((s,i)=>s+Number(i.unit_price)*Number(i.quantity),0);
  const paid = currentOrder ? payments.filter(p=>p.order_id===currentOrder.id).reduce((s,p)=>s+Number(p.amount),0) : 0;
  const due = Math.max(0,total-paid);
  const categoryProducts = useMemo(()=>products.filter(p=>(category==="all"||p.category_id===category)&&p.name.toLowerCase().includes(search.toLowerCase())),[products,category,search]);

  const signIn = async e => {
    e.preventDefault();setAuthError("");
    const {error}=await supabase.auth.signInWithPassword({email,password});
    if(error)setAuthError(error.message);
  };
  const signUp = async e => {
    e.preventDefault();setAuthError("");setNotice("");
    const {data,error}=await supabase.auth.signUp({
      email,
      password,
      options:{
        emailRedirectTo:window.location.origin,
        data:{display_name:displayName,requested_role:requestedRole}
      }
    });
    if(error){setAuthError(error.message);return;}
    if(data.session){
      const {data:created,error:profileError}=await supabase.rpc("create_my_profile",{
        p_display_name:displayName||email.split("@")[0],
        p_requested_role:requestedRole
      });
      if(profileError)setAuthError(profileError.message);
      else {setProfile(created);setNotice(created.role==="admin"?"Primo account creato: sei amministratore." : "Account creato. Puoi accedere al gestionale.");}
    } else {
      setNotice("Account registrato. Apri il link ricevuto via email per confermare l’indirizzo; poi torna qui e accedi per completare il profilo.");
      setAuthMode("login");
    }
  };
  const completeFirstProfile = async e => {
    e.preventDefault();setAuthError("");
    const {data,error}=await supabase.rpc("create_my_profile",{
      p_display_name:displayName||session.user.email?.split("@")[0]||"Utente",
      p_requested_role:requestedRole
    });
    if(error)setAuthError(error.message);else setProfile(data);
  };
  const logout=()=>supabase.auth.signOut();

  const openTable = table => {
    setSelectedTable(table);setSelectedOrder(orderForTable(table.id)?.id||null);setCart([]);
    setActive("tables");
  };
  const addToCart = product => setCart(prev=>{
    const found=prev.find(x=>x.id===product.id);
    return found?prev.map(x=>x.id===product.id?{...x,quantity:x.quantity+1}:x):[...prev,{...product,quantity:1,notes:""}];
  });
  const updateCartQty=(id,delta)=>setCart(prev=>prev.map(x=>x.id===id?{...x,quantity:x.quantity+delta}:x).filter(x=>x.quantity>0));
  const sendOrder=async()=>{
    if(!selectedTable||cart.length===0)return;
    setLoading(true);let order=currentOrder;
    if(!order){
      const {data,error}=await supabase.from("orders").insert({restaurant_id:restaurantId,table_id:selectedTable.id,opened_by:session.user.id,status:"open"}).select().single();
      if(error?.code==="23505"){
        const existing=await supabase.from("orders").select("*").eq("restaurant_id",restaurantId).eq("table_id",selectedTable.id).in("status",["open","in_kitchen","ready","served"]).maybeSingle();
        if(existing.error||!existing.data){setNotice(error.message);setLoading(false);return;} order=existing.data;
      } else if(error){setNotice(error.message);setLoading(false);return;} else {order=data;}
      setSelectedOrder(order.id);
    }
    const payload=cart.map(x=>({order_id:order.id,restaurant_id:restaurantId,menu_item_id:x.id,item_name:x.name,unit_price:x.price,quantity:x.quantity,notes:x.notes||"",sent_at:new Date().toISOString(),kitchen_status:"pending"}));
    const {error}=await supabase.from("order_items").insert(payload);
    if(error)setNotice(error.message);else {setCart([]);setNotice("Comanda inviata in cucina.");await refresh();}
    setLoading(false);
  };
  const updateKitchen=async(item,status)=>{
    const {error}=await supabase.from("order_items").update({kitchen_status:status}).eq("id",item.id);
    if(error)setNotice(error.message);else await refresh();
  };
  const addMenuItem=async()=>{
    const payload={restaurant_id:restaurantId,category_id:draft.category_id||null,name:draft.name,description:draft.description||"",price:Number(draft.price||0),sort_order:products.length};
    const {error}=await supabase.from("menu_items").insert(payload);
    if(error)setNotice(error.message);else {setModal(null);setDraft({});await refresh();}
  };
  const saveCategory=async()=>{
    const {error}=await supabase.from("menu_categories").insert({restaurant_id:restaurantId,name:draft.name,sort_order:categories.length*10});
    if(error)setNotice(error.message);else {setModal(null);setDraft({});await refresh();}
  };
  const removeProduct=async p=>{
    if(!confirm(`Rimuovere "${p.name}" dal menu?`))return;
    const {error}=await supabase.from("menu_items").update({is_active:false}).eq("id",p.id);
    if(error)setNotice(error.message);else await refresh();
  };
  const removeCategory=async c=>{
    if(!confirm(`Disattivare la categoria "${c.name}"?`))return;
    const {error}=await supabase.from("menu_categories").update({is_active:false}).eq("id",c.id);
    if(error)setNotice(error.message);else await refresh();
  };
  const payAndClose=async()=>{
    if(!currentOrder||due<=0)return;
    const method=draft.method||"cash";
    const {error}=await supabase.from("payments").insert({order_id:currentOrder.id,restaurant_id:restaurantId,amount:due,method,received_by:session.user.id});
    if(error){setNotice(error.message);return;}
    const {error:oe}=await supabase.from("orders").update({status:"closed",closed_at:new Date().toISOString()}).eq("id",currentOrder.id);
    if(oe)setNotice(oe.message);else {setNotice("Conto saldato e tavolo liberato.");setSelectedTable(null);setSelectedOrder(null);setDraft({});await refresh();}
  };

  if(!supabaseUrl||!supabaseKey||!restaurantId)return <SetupMissing/>;
  if(authLoading)return <div className="center-screen"><div className="loader"/><span>Caricamento ImpastoDesk…</span></div>;
  if(!session)return <div className="auth-wrap"><div className="auth-card"><div className="brand-mark">I</div><div className="eyebrow">GESTIONALE RISTORANTE</div><h1>ImpastoDesk</h1><p className="muted">Ordini, tavoli e cucina. Tutto sincronizzato.</p><form onSubmit={authMode==="login"?signIn:signUp} className="stack">
    {authMode==="signup"&&<><label>Nome e cognome<input value={displayName} onChange={e=>setDisplayName(e.target.value)} required placeholder="Il tuo nome"/></label><label>Ruolo richiesto<select value={requestedRole} onChange={e=>setRequestedRole(e.target.value)}><option value="waiter">Cameriere</option><option value="kitchen">Cuoco / Cucina</option><option value="cashier">Cassa</option></select></label><p className="tiny muted" style={{margin:0}}>Il primo account del ristorante diventa automaticamente amministratore. Gli account successivi entrano con il ruolo scelto.</p></>}
    <label>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required placeholder="nome@ristorante.it"/></label>
    <label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required minLength="6" placeholder="Almeno 6 caratteri"/></label>
    {authError&&<div className="error">{authError}</div>}{notice&&<div className="success">{notice}</div>}
    <button className="primary full" type="submit">{authMode==="login"?"Accedi":"Crea account"}</button>
  </form><button className="text-button" onClick={()=>{setAuthMode(authMode==="login"?"signup":"login");setAuthError("");setNotice("");}}>{authMode==="login"?"Non hai un account? Registrati":"Hai già un account? Accedi"}</button><p className="tiny muted">Per registrarsi, ogni membro dello staff deve usare la propria email e confermarla.</p></div></div>;
  if(!profile)return <div className="auth-wrap"><div className="auth-card"><div className="brand-mark">I</div><h1>Completa il profilo</h1><p className="muted">Conferma il tuo nome e scegli il ruolo. Il primo profilo del ristorante viene promosso automaticamente ad amministratore.</p><form onSubmit={completeFirstProfile} className="stack"><label>Nome visualizzato<input value={displayName} onChange={e=>setDisplayName(e.target.value)} required/></label><label>Ruolo richiesto<select value={requestedRole} onChange={e=>setRequestedRole(e.target.value)}><option value="waiter">Cameriere</option><option value="kitchen">Cuoco / Cucina</option><option value="cashier">Cassa</option></select></label>{authError&&<div className="error">{authError}</div>}<button className="primary full">Completa registrazione</button></form><button className="text-button" onClick={logout}>Esci</button></div></div>;

  const isAdmin=profile.role==="admin";
  const nav = profile.role==="kitchen"
    ? [{id:"kitchen",label:"Cucina",icon:ChefHat}]
    : profile.role==="waiter"
      ? [{id:"tables",label:"Tavoli e ordini",icon:Utensils}]
      : profile.role==="cashier"
        ? [{id:"tables",label:"Cassa e tavoli",icon:Wallet},{id:"menu",label:"Menu",icon:Utensils}]
        : [{id:"tables",label:"Tavoli e cassa",icon:LayoutDashboard},{id:"kitchen",label:"Cucina",icon:ChefHat},{id:"menu",label:"Menu",icon:Utensils}];

  return <div className="app-shell">
    <aside className="sidebar"><div className="brand"><div className="brand-mark small">I</div><div><b>ImpastoDesk</b><span>GESTIONALE</span></div></div>
      <div className="restaurant-chip"><span className="online-dot"/><span>Impasto · Servizio attivo</span></div>
      <div className="nav-label">WORKSPACE</div>{nav.map(n=><button key={n.id} className={`nav-item ${active===n.id?"active":""}`} onClick={()=>{setActive(n.id);setSelectedTable(null);setSelectedOrder(null);setCart([]);}}><n.icon size={18}/>{n.label}</button>)}
      <div className="sidebar-bottom"><div className="user-chip"><div className="avatar">{(profile.display_name||"U").slice(0,1).toUpperCase()}</div><div><b>{profile.display_name||session.user.email}</b><span>{roleNames[profile.role]}</span></div></div><button className="nav-item" onClick={logout}><LogOut size={18}/>Esci</button></div>
    </aside>
    <main className="main">
      <header className="topbar"><div><div className="eyebrow">IMPASTO · GESTIONE RISTORANTE</div><h2>{active==="tables"?"Tavoli e ordini":active==="kitchen"?"Pass cucina":"Gestione menu"}</h2></div><div className="top-actions"><span className="live-pill"><i/> Sincronizzato</span><button className="icon-btn" onClick={refresh} title="Aggiorna"><RefreshCw size={17}/></button><div className="avatar">{(profile.display_name||"U").slice(0,1).toUpperCase()}</div></div></header>
      {notice&&<div className="notice" onClick={()=>setNotice("")}>{notice}<button><X size={14}/></button></div>}
      {active==="tables"&&<div className="content-grid">
        <section className="panel tables-panel"><div className="section-head"><div><h3>{profile.role==="waiter"?"Seleziona un tavolo":"Situazione sala"}</h3><p className="muted">Seleziona un tavolo per aprire il conto e gestire le comande.</p></div><span className="count-chip">{tables.length} tavoli</span></div>
          <div className="legend"><span><i className="free"/>Libero</span><span><i className="busy"/>Occupato</span><span><i className="ready"/>Pronto</span></div>
          <div className="table-grid">{tables.map(t=>{const o=orderForTable(t.id);const its=o?items.filter(i=>i.order_id===o.id&&i.kitchen_status!=="cancelled"):[];const ready=its.length>0&&its.every(i=>i.kitchen_status==="ready"||i.kitchen_status==="served");return <button key={t.id} className={`table-tile ${o?(ready?"is-ready":"is-busy"):"is-free"} ${selectedTable?.id===t.id?"selected":""}`} onClick={()=>openTable(t)}><span className="table-icon"><Utensils size={18}/></span><b>{t.table_number}</b><span className="table-state">{o?ready?"Pronto":"Occupato":"Libero"}</span>{o&&<span className="table-sum">{money(its.reduce((s,i)=>s+i.unit_price*i.quantity,0))}</span>}</button>})}</div>
        </section>
        <section className="panel order-panel">
          {!selectedTable?<div className="empty-state"><div className="empty-icon"><ReceiptText size={28}/></div><h3>Nessun tavolo selezionato</h3><p>Scegli un tavolo dalla sala per visualizzare il conto o inserire una nuova comanda.</p></div>:
          <><div className="section-head"><div><div className="eyebrow">DETTAGLIO TAVOLO</div><h3>Tavolo {selectedTable.table_number}</h3><p className="muted">{currentOrder?"Conto aperto":"Nessun conto aperto"}</p></div><button className="icon-btn" onClick={()=>{setSelectedTable(null);setSelectedOrder(null);setCart([]);}}><X size={17}/></button></div>
            {currentItems.length>0?<div className="order-lines">{currentItems.map(i=><div className="order-line" key={i.id}><div className="line-main"><b>{i.quantity} × {i.item_name}</b><span>{i.notes||" "}</span></div><b>{money(i.unit_price*i.quantity)}</b></div>)}</div>:<div className="empty-inline">Ancora nessuna ordinazione per questo tavolo.</div>}
            {cart.length>0&&<div className="cart-box"><div className="eyebrow">NUOVA COMANDA</div>{cart.map(x=><div className="order-line" key={x.id}><div className="line-main"><b>{x.name}</b><span>{money(x.price)} cad.</span></div><div className="qty"><button onClick={()=>updateCartQty(x.id,-1)}><Minus size={13}/></button><b>{x.quantity}</b><button onClick={()=>updateCartQty(x.id,1)}><Plus size={13}/></button></div></div>)}</div>}
            <div className="total-box"><span>Totale ordine</span><b>{money(total+cart.reduce((s,x)=>s+x.price*x.quantity,0))}</b></div>
            <div className="order-actions"><button className="secondary" onClick={()=>setActive("menu")}><Plus size={16}/> Aggiungi prodotti</button>{cart.length>0&&<button className="primary" disabled={loading} onClick={sendOrder}><Send size={16}/> Invia in cucina</button>}</div>
            {profile.role!=="waiter"&&currentOrder&&<div className="payment-box"><div className="payment-row"><span>Pagato</span><b>{money(paid)}</b></div><div className="payment-row due"><span>Da pagare</span><b>{money(due)}</b></div><select value={draft.method||"cash"} onChange={e=>setDraft({...draft,method:e.target.value})}><option value="cash">Contanti</option><option value="card">Carta</option><option value="other">Altro</option></select><button className="primary full" disabled={due<=0} onClick={payAndClose}><CircleDollarSign size={17}/> Incassa e libera tavolo</button></div>}
          </>}
        </section>
      </div>}
      {active==="menu"&&<div className="panel menu-panel"><div className="section-head"><div><h3>Menu digitale</h3><p className="muted">Categorie e prodotti sono modificabili. Le rimozioni li nascondono dal menu senza cancellare lo storico.</p></div><div className="inline-actions"><button className="secondary" onClick={()=>{setDraft({});setModal("category");}}><Plus size={15}/> Categoria</button><button className="primary" onClick={()=>{setDraft({category_id:categories[0]?.id||"",price:""});setModal("product");}}><Plus size={15}/> Prodotto</button></div></div>
        <div className="menu-toolbar"><div className="searchbox"><Search size={16}/><input placeholder="Cerca un prodotto…" value={search} onChange={e=>setSearch(e.target.value)}/></div><div className="category-tabs"><button className={category==="all"?"selected":""} onClick={()=>setCategory("all")}>Tutti</button>{categories.map(c=><button key={c.id} className={category===c.id?"selected":""} onClick={()=>setCategory(c.id)}>{c.name}</button>)}</div></div>
        <div className="product-list">{categoryProducts.map(p=><div className="product-row" key={p.id}><div className="product-symbol"><Utensils size={17}/></div><div className="product-info"><b>{p.name}</b><span>{categories.find(c=>c.id===p.category_id)?.name||"Senza categoria"}{p.description?` · ${p.description}`:""}</span></div><b className="product-price">{money(p.price)}</b>{profile.role!=="waiter"&&<button className="icon-btn danger-ghost" onClick={()=>removeProduct(p)}><Trash2 size={16}/></button>}{profile.role==="waiter"&&<button className="small-primary" onClick={()=>{if(!selectedTable){setNotice("Seleziona prima un tavolo nella schermata Tavoli.");return;}addToCart(p);setActive("tables");}}>Aggiungi</button>}</div>)}{categoryProducts.length===0&&<div className="empty-inline">Nessun prodotto in questa categoria. Aggiungilo con il pulsante “Prodotto”.</div>}</div>
        {profile.role!=="waiter"&&<div className="category-manage"><b>Categorie</b>{categories.map(c=><span className="category-manage-chip" key={c.id}>{c.name}<button onClick={()=>removeCategory(c)}><X size={12}/></button></span>)}</div>}
      </div>}
      {active==="kitchen"&&<div className="kitchen-wrap"><div className="section-head"><div><h3>Comande da preparare</h3><p className="muted">Le nuove ordinazioni arrivano automaticamente da tutti i dispositivi.</p></div><span className="count-chip">{activeOrders.filter(o=>["open","in_kitchen","ready"].includes(o.status)).length} tavoli attivi</span></div>
        <div className="kitchen-columns">{activeOrders.filter(o=>items.some(i=>i.order_id===o.id&&i.sent_at&&i.kitchen_status!=="served"&&i.kitchen_status!=="cancelled")).map(o=>{const t=tables.find(x=>x.id===o.table_id);const its=items.filter(i=>i.order_id===o.id&&i.sent_at&&i.kitchen_status!=="served"&&i.kitchen_status!=="cancelled");return <article className="ticket" key={o.id}><div className="ticket-head"><div><span className="eyebrow">COMANDA</span><h3>Tavolo {t?.table_number||"—"}</h3></div><span className="ticket-time"><Clock3 size={14}/>{new Date(o.opened_at).toLocaleTimeString("it-IT",{hour:"2-digit",minute:"2-digit"})}</span></div><div className="ticket-items">{its.map(i=><div className="ticket-item" key={i.id}><div><b>{i.quantity} × {i.item_name}</b>{i.notes&&<span className="ticket-note">{i.notes}</span>}</div><select value={i.kitchen_status} onChange={e=>updateKitchen(i,e.target.value)}><option value="pending">Da fare</option><option value="preparing">In preparazione</option><option value="ready">Pronto</option></select></div>)}</div><div className="ticket-footer"><span>{its.filter(i=>i.kitchen_status==="ready").length}/{its.length} pronti</span><button className="secondary compact" onClick={async()=>{for(const i of its)if(i.kitchen_status!=="ready")await updateKitchen(i,"ready");}}>Segna tutto pronto <Check size={14}/></button></div></article>})}{activeOrders.filter(o=>items.some(i=>i.order_id===o.id&&i.sent_at&&i.kitchen_status!=="served"&&i.kitchen_status!=="cancelled")).length===0&&<div className="empty-state wide"><div className="empty-icon"><ChefHat size={28}/></div><h3>Nessuna comanda in attesa</h3><p>Quando un cameriere invia un ordine, comparirà qui automaticamente.</p></div>}</div>
      </div>}
    </main>
    {modal&&<div className="modal-backdrop" onClick={()=>setModal(null)}><div className="modal" onClick={e=>e.stopPropagation()}><div className="section-head"><h3>{modal==="product"?"Nuovo prodotto":"Nuova categoria"}</h3><button className="icon-btn" onClick={()=>setModal(null)}><X size={17}/></button></div>{modal==="product"?<div className="stack"><label>Nome prodotto<input value={draft.name||""} onChange={e=>setDraft({...draft,name:e.target.value})}/></label><label>Descrizione<input value={draft.description||""} onChange={e=>setDraft({...draft,description:e.target.value})}/></label><label>Categoria<select value={draft.category_id||""} onChange={e=>setDraft({...draft,category_id:e.target.value})}><option value="">Senza categoria</option>{categories.map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select></label><label>Prezzo (€)<input type="number" min="0" step="0.01" value={draft.price||""} onChange={e=>setDraft({...draft,price:e.target.value})}/></label><button className="primary full" disabled={!draft.name||draft.price===""} onClick={addMenuItem}>Salva prodotto</button></div>:<div className="stack"><label>Nome categoria<input value={draft.name||""} onChange={e=>setDraft({...draft,name:e.target.value})} placeholder="Es. Antipasti"/></label><button className="primary full" disabled={!draft.name} onClick={saveCategory}>Crea categoria</button></div>}</div></div>}
  </div>;
}

function SetupMissing(){return <div className="center-screen"><div className="auth-card"><h1>Configura ImpastoDesk</h1><p>Inserisci URL, chiave publishable e ID ristorante nel file <code>.env</code>. Consulta il README incluso nel pacchetto.</p></div></div>}

createRoot(document.getElementById("root")).render(<App/>);
