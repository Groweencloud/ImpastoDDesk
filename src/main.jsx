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
  const [closedOrders,setClosedOrders] = useState([]);
  const [dailyClosings,setDailyClosings] = useState([]);
  const [calendarMonth,setCalendarMonth] = useState(()=>new Date(new Date().getFullYear(),new Date().getMonth(),1));
  const [selectedLedgerDate,setSelectedLedgerDate] = useState(()=>new Date().toLocaleDateString("en-CA"));
  const [staffPending,setStaffPending] = useState(false);
  const [expandedReceipt,setExpandedReceipt] = useState(null);
  const [staffChoices,setStaffChoices] = useState([]);
  const [staffProfiles,setStaffProfiles] = useState([]);
  const [expandedCategory,setExpandedCategory] = useState(null);
  const [selectedTable,setSelectedTable] = useState(null);
  const [selectedOrder,setSelectedOrder] = useState(null);
  const [cart,setCart] = useState([]);
  const [category,setCategory] = useState("all");
  const [search,setSearch] = useState("");
  const [loading,setLoading] = useState(false);
  const [modal,setModal] = useState(null);
  const [draft,setDraft] = useState({});
  const [adminEmail,setAdminEmail] = useState("");
  const [adminName,setAdminName] = useState("");
  const [inviteFlow,setInviteFlow] = useState(()=>new URLSearchParams(window.location.hash.slice(1)).get("type")==="invite");
  const [invitePassword,setInvitePassword] = useState("");
  const [invitePasswordConfirm,setInvitePasswordConfirm] = useState("");
  const [editingPriceId,setEditingPriceId] = useState(null);
  const [editingPriceValue,setEditingPriceValue] = useState("");
  const [ticketPreview,setTicketPreview] = useState(null);
  const [ticketPdfUrl,setTicketPdfUrl] = useState("");
  const [autoPrintEnabled,setAutoPrintEnabled] = useState(false);

  useEffect(()=>{
    supabase.auth.getSession().then(({data})=>setSession(data.session));
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,s)=>setSession(s));
    return ()=>subscription.unsubscribe();
  },[]);

  useEffect(()=>{
    let alive=true;
    async function loadProfile(){
      setAuthLoading(true);
      if(!session){setProfile(null);setStaffPending(false);setAuthLoading(false);return;}
      if(session.user.is_anonymous){
        await supabase.auth.signOut();
        if(alive){setProfile(null);setStaffPending(false);setAuthError("L’accesso anonimo non è più disponibile. Usa email e password.");setAuthLoading(false);}
        return;
      }
      const {data,error}=await supabase.from("profiles").select("*").eq("id",session.user.id).maybeSingle();
      if(!alive)return;
      if(data){setProfile(data);setStaffPending(false);setAuthError("");setAuthLoading(false);return;}
      const metadata=session.user.user_metadata||{};
      const displayName=metadata.display_name||session.user.email?.split("@")[0]||"Dipendente";
      const requestedRole=metadata.requested_role||"waiter";
      const bootstrap=await supabase.rpc("create_my_profile",{p_display_name:displayName,p_requested_role:requestedRole});
      if(!alive)return;
      if(bootstrap.data){setProfile(bootstrap.data);setStaffPending(false);setAuthError("");setAuthLoading(false);return;}
      const request=await supabase.rpc("staff_register_request",{p_display_name:displayName,p_requested_role:requestedRole});
      if(alive){setProfile(null);setStaffPending(request.data?.status==="pending");setAuthError(request.error?.message||error?.message||"");setAuthLoading(false);}
    }
    loadProfile();
    return ()=>{alive=false;};
  },[session]);

  const refresh = async (showLoading=true) => {
    if(!profile) return;
    if(showLoading)setLoading(true);
    const [t,c,p,o,pay,closed,ledger,restaurant] = await Promise.all([
      supabase.from("dining_tables").select("*").eq("restaurant_id",restaurantId).eq("is_active",true).order("table_number"),
      supabase.from("menu_categories").select("*").eq("restaurant_id",restaurantId).eq("is_active",true).order("sort_order"),
      supabase.from("menu_items").select("*").eq("restaurant_id",restaurantId).eq("is_active",true).order("sort_order"),
      supabase.from("orders").select("*").eq("restaurant_id",restaurantId).in("status",["open","in_kitchen","ready","served"]).order("opened_at"),
      supabase.from("payments").select("*").eq("restaurant_id",restaurantId).order("paid_at"),
      supabase.from("orders").select("*,dining_tables(table_number)").eq("restaurant_id",restaurantId).eq("status","closed").order("closed_at",{ascending:false}),
      supabase.from("daily_closings").select("*").eq("restaurant_id",restaurantId).order("business_date",{ascending:false}),
      supabase.from("restaurants").select("auto_print_enabled").eq("id",restaurantId).maybeSingle()
    ]);
    const orderIds=[...new Set([...(o.data||[]),...(closed.data||[])].map(order=>order.id))];
    const itemResults=await Promise.all(orderIds.map(orderId=>
      supabase.from("order_items").select("*").eq("order_id",orderId).order("created_at")
    ));
    const itemErrors=itemResults.filter(result=>result.error);
    const i={
      data:itemResults.flatMap(result=>result.data||[]),
      error:itemErrors[0]?.error||null
    };
    const errors=[t,c,p,o,i,pay,closed,ledger].filter(x=>x.error);
    if(errors.length) setNotice(errors[0].error.message);
    if(restaurant.data)setAutoPrintEnabled(!!restaurant.data.auto_print_enabled);
    setTables(t.data||[]);setCategories(c.data||[]);setProducts(p.data||[]);
    setOrders(o.data||[]);setItems(i.data||[]);setPayments(pay.data||[]);setClosedOrders(closed.data||[]);setDailyClosings(ledger.data||[]);
    if(profile.role==="admin"){const staff=await supabase.from("staff_profiles").select("*").eq("restaurant_id",restaurantId).order("display_name");setStaffProfiles(staff.data||[]);}
    if(showLoading)setLoading(false);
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
      .on("postgres_changes",{event:"UPDATE",schema:"public",table:"restaurants",filter:`id=eq.${restaurantId}`},payload=>setAutoPrintEnabled(!!payload.new?.auto_print_enabled))
      .subscribe();
    return ()=>{supabase.removeChannel(channel);};
  },[profile]);

  useEffect(()=>{
    if(!profile || !autoPrintEnabled || !/Android/i.test(navigator.userAgent)) return;
    let alive=true;
    const pending=new Map();
    let printQueue=Promise.resolve();
    const channel=supabase.channel("impastodesk-rawbt-auto-print")
      .on("postgres_changes",{
        event:"INSERT",schema:"public",table:"order_items",
        filter:`restaurant_id=eq.${restaurantId}`
      },({new:row})=>{
        if(!alive || !row?.order_id || !row?.sent_at) return;
        const key=row.order_id+":"+row.sent_at;
        if(pending.has(key)) clearTimeout(pending.get(key));
        const timer=setTimeout(()=>{
          pending.delete(key);
          printQueue=printQueue.then(async()=>{
            if(!alive) return;
            const printedKey="impastodesk_printed_batches";
            let printed=[];
            try{printed=JSON.parse(localStorage.getItem(printedKey)||"[]");}catch{printed=[];}
            if(printed.includes(key)) return;
            const [{data:batch,error:batchError},{data:order,error:orderError}]=await Promise.all([
              supabase.from("order_items").select("*").eq("restaurant_id",restaurantId).eq("order_id",row.order_id).eq("sent_at",row.sent_at).order("created_at"),
              supabase.from("orders").select("opened_by_name,dining_tables(table_number)").eq("id",row.order_id).maybeSingle()
            ]);
            if(batchError) throw batchError;
            if(orderError) throw orderError;
            if(!batch?.length || !alive) return;
            const tableNumber=order?.dining_tables?.table_number ?? "—";
            const lines=[
              "IMPASTO - CUCINA",
              "TAVOLO "+tableNumber,
              new Date(row.sent_at).toLocaleString("it-IT",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"}),
              "Cameriere: "+(order?.opened_by_name||"—"),
              "--------------------------------"
            ];
            batch.forEach(item=>{
              lines.push(String(item.quantity)+" x "+(item.item_name||""));
              if(item.notes) lines.push("NOTE: "+item.notes);
              lines.push("");
            });
            lines.push("--------------------------------","NUOVA COMANDA","","","");
            const bytes=new TextEncoder().encode(lines.join("\n"));
            let binary="";
            bytes.forEach(byte=>{binary+=String.fromCharCode(byte);});
            const base64=btoa(binary);
            printed=[...printed.filter(value=>value!==key),key].slice(-100);
            localStorage.setItem(printedKey,JSON.stringify(printed));
            if(window.ImpastoPrinter?.print){
              const result=window.ImpastoPrinter.print(base64);
              if(typeof result==="string" && result.startsWith("ERROR")) throw new Error(result);
            } else {
              window.location.href="intent:base64,"+base64+"#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;";
            }
            await new Promise(resolve=>setTimeout(resolve,1400));
          }).catch(error=>console.error("ImpastoDesk stampa automatica:",error));
        },900);
        pending.set(key,timer);
      })
      .subscribe();
    return ()=>{
      alive=false;
      pending.forEach(timer=>clearTimeout(timer));
      pending.clear();
      supabase.removeChannel(channel);
    };
  },[profile,autoPrintEnabled]);

  const testRawBt=()=>{
    const testText="IMPASTO - TEST STAMPA\\nCollegamento RawBT OK\\n\\n\\n";
    const bytes=new TextEncoder().encode(testText);
    let binary="";
    bytes.forEach(byte=>{binary+=String.fromCharCode(byte);});
    const base64=btoa(binary);
    if(window.ImpastoPrinter?.print){
      const result=window.ImpastoPrinter.print(base64);
      if(typeof result==="string" && result.startsWith("ERROR")) setNotice("Errore RawBT: "+result);
    } else {
      window.location.href="intent:base64,"+base64+"#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;";
    }
  };
  const toggleAutoPrint=async()=>{
    if(!isAdmin)return;
    const next=!autoPrintEnabled;
    setLoading(true);
    const {error}=await supabase.from("restaurants").update({auto_print_enabled:next}).eq("id",restaurantId);
    setLoading(false);
    if(error){setNotice("Impossibile aggiornare la stampa automatica: "+error.message);return;}
    setAutoPrintEnabled(next);
    setNotice(next?"Stampa automatica attivata per tutto il ristorante.":"Stampa automatica disattivata per tutto il ristorante.");
  };

  const hasNativePrinterBridge=!!window.ImpastoPrinter?.isAvailable?.();
  const activeOrders=orders.filter(o=>o.status!=="closed"&&o.status!=="cancelled");
  const orderForTable = tableId => activeOrders.find(o=>o.table_id===tableId);
  const currentOrder = (selectedOrder ? orders.find(o=>o.id===selectedOrder) : null) || (selectedTable ? orderForTable(selectedTable.id) : null);
  const currentItems = currentOrder ? items.filter(i=>i.order_id===currentOrder.id && i.kitchen_status!=="cancelled") : [];
  const total = currentItems.reduce((s,i)=>s+Number(i.unit_price)*Number(i.quantity),0);
  const paid = currentOrder ? payments.filter(p=>p.order_id===currentOrder.id).reduce((s,p)=>s+Number(p.amount),0) : 0;
  const due = Math.max(0,total-paid);
  const sortedCategories = useMemo(()=>[...categories].sort((a,b)=>a.name.localeCompare(b.name,"it",{sensitivity:"base"})),[categories]);
  const categoryProducts = useMemo(()=>products.filter(p=>(category==="all"||p.category_id===category)&&p.name.toLowerCase().includes(search.toLowerCase())),[products,category,search]);
  const cartQty = id => cart.filter(x=>x.id===id).reduce((sum,x)=>sum+x.quantity,0);

  const signIn = async e => {
    e.preventDefault();setAuthError("");
    const {error}=await supabase.auth.signInWithPassword({email,password});
    if(error)setAuthError(error.message);
  };
  const completeAdminInvite = async e => {
    e.preventDefault();setAuthError("");
    if(invitePassword.length<8){setAuthError("La password deve contenere almeno 8 caratteri.");return;}
    if(invitePassword!==invitePasswordConfirm){setAuthError("Le password non coincidono.");return;}
    setLoading(true);
    const {error}=await supabase.auth.updateUser({password:invitePassword});
    setLoading(false);
    if(error){setAuthError(error.message);return;}
    window.history.replaceState({},document.title,window.location.pathname+window.location.search);
    setInviteFlow(false);setInvitePassword("");setInvitePasswordConfirm("");
    setNotice("Password impostata correttamente. Ora puoi usare ImpastoDesk.");
  };
  const staffLogin = async () => {
    setAuthError("");setAuthLoading(true);
    const {error}=await supabase.auth.signInAnonymously();
    if(error){setAuthError(error.message);setAuthLoading(false);}
  };
  const chooseStaff = async id => {
    setAuthError("");
    const {data,error}=await supabase.rpc("staff_select",{p_staff_profile_id:id});
    if(error){setAuthError(error.message);return;}
    setProfile(data);
  };
  const signUp = async e => {
    e.preventDefault();setAuthError("");setNotice("");
    if(password.length<8){setAuthError("La password deve contenere almeno 8 caratteri.");return;}
    const {data,error}=await supabase.auth.signUp({email:email.trim().toLowerCase(),password,options:{emailRedirectTo:window.location.origin,data:{display_name:displayName,requested_role:requestedRole}}});
    if(error){setAuthError(error.message);return;}
    if(data.session){
      const bootstrap=await supabase.rpc("create_my_profile",{p_display_name:displayName||email.split("@")[0],p_requested_role:requestedRole});
      if(bootstrap.data){
        setNotice(bootstrap.data.role==="admin"?"Primo account creato come amministratore. Ora puoi accedere.":"Account già attivo. Ora puoi accedere.");
      } else {
        const {error:requestError}=await supabase.rpc("staff_register_request",{p_display_name:displayName||email.split("@")[0],p_requested_role:requestedRole});
        if(requestError){setAuthError(requestError.message);return;}
        setNotice("Richiesta di accesso inviata. Potrai entrare dopo l’approvazione dell’amministratore.");
      }
      await supabase.auth.signOut();
    } else {
      setNotice("La conferma email è ancora attiva nelle impostazioni di Supabase. Disattivala per permettere l’invio diretto della richiesta all’amministratore.");
    }
    setAuthMode("login");setPassword("");
  };
  const completeFirstProfile = async e => {
    e.preventDefault();setAuthError("");
    const {data,error}=await supabase.rpc("create_my_profile",{
      p_display_name:displayName||session.user.email?.split("@")[0]||"Utente",
      p_requested_role:requestedRole
    });
    if(error)setAuthError(error.message);else setProfile(data);
  };
  const logout=()=>{setProfile(null);setStaffPending(false);setStaffChoices([]);supabase.auth.signOut();};

  const openTable = table => {
    setSelectedTable(table);setSelectedOrder(orderForTable(table.id)?.id||null);setCart([]);
    setActive("tables");
  };
  const addToCart = (product,notes="") => setCart(prev=>[...prev,{...product,quantity:1,notes,cartKey:`${product.id}-${Date.now()}-${Math.random().toString(36).slice(2,7)}`}]);
  const updateCartLineQty=(cartKey,delta)=>setCart(prev=>prev.map(x=>x.cartKey===cartKey?{...x,quantity:x.quantity+delta}:x).filter(x=>x.quantity>0));
  const removeLastCartProduct=id=>setCart(prev=>{const index=prev.map(x=>x.id).lastIndexOf(id);if(index<0)return prev;return prev.map((x,i)=>i===index?{...x,quantity:x.quantity-1}:x).filter(x=>x.quantity>0);});
  const updateCartNote=(cartKey,notes)=>setCart(prev=>prev.map(x=>x.cartKey===cartKey?{...x,notes}:x));
  const saveProductNote=()=>{if(!draft.noteProduct)return;const productId=draft.noteProduct.id;const note=(draft.note||"").trim();setCart(prev=>prev.map(line=>line.id===productId?{...line,notes:note}:line));setModal(null);setDraft({});setNotice("Nota aggiunta ai prodotti già selezionati.");};
  const sendOrder=async()=>{
    if(!selectedTable||cart.length===0||loading)return;
    const tableNumber=selectedTable.table_number;
    const ticketLines=cart.map(x=>({name:x.name,quantity:x.quantity,notes:x.notes||""}));
    const waiterName=profile.display_name;
    const sentAt=new Date().toISOString();
    let stage="preparazione";
    setLoading(true);
    try {
      let order=currentOrder;
      if(!order){
        stage="creazione ordine";
        const {data,error}=await supabase.from("orders").insert({
          restaurant_id:restaurantId,table_id:selectedTable.id,
          opened_by:session.user.id,opened_by_name:profile.display_name,status:"open"
        }).select().single();
        if(error?.code==="23505"){
          const existing=await supabase.from("orders").select("*")
            .eq("restaurant_id",restaurantId).eq("table_id",selectedTable.id)
            .in("status",["open","in_kitchen","ready","served"]).maybeSingle();
          if(existing.error)throw new Error("Ricerca ordine esistente: "+existing.error.message);
          if(!existing.data)throw new Error("Ordine già presente ma non recuperabile. "+error.message);
          order=existing.data;
        } else if(error) {
          throw new Error("Creazione ordine: "+error.message);
        } else {
          order=data;
        }
        if(!order?.id)throw new Error("Il database non ha restituito l'ID dell'ordine.");
        setSelectedOrder(order.id);
      }
      stage="salvataggio prodotti";
      const payload=cart.map(x=>({
        order_id:order.id,restaurant_id:restaurantId,menu_item_id:x.id,
        item_name:x.name,unit_price:x.price,quantity:x.quantity,notes:x.notes||"",
        sent_at:sentAt,kitchen_status:"pending",added_by_name:profile.display_name
      }));
      const {error}=await supabase.from("order_items").insert(payload);
      if(error)throw new Error("Salvataggio prodotti: "+error.message);

      setCart([]);
      if(autoPrintEnabled){setTicketPreview(null);setNotice("Comanda inviata in cucina. La stampa automatica è attiva sul tablet della cucina.");}
      else {setTicketPreview({tableNumber,lines:ticketLines,waiterName,sentAt});setNotice("Comanda inviata in cucina. Puoi stampare il promemoria oppure continuare senza stampare.");}
      refresh(false).catch(error=>setNotice("Comanda inviata. Aggiornamento tavoli non riuscito: "+(error?.message||"riprova.")));
    } catch(error) {
      setNotice("Invio non completato ("+stage+"): "+(error?.message||"errore imprevisto"));
    } finally {
      setLoading(false);
    }
  };
  const printKitchenTicket=async()=>{
    const ticket=document.querySelector(".kitchen-ticket-print");
    if(!ticket){setNotice("Anteprima della comanda non disponibile.");return;}
    const isMobile=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||window.matchMedia("(max-width: 700px)").matches;
    if(isMobile){
      // Nelle web app installate su iOS window.print() può non essere supportato.
      // Creiamo un PDF leggero e lo passiamo al menu Condividi/Stampa del sistema.
      const cp1252 = value => {
        const special = {"€":0x80,"‚":0x82,"ƒ":0x83,"„":0x84,"…":0x85,"†":0x86,"‡":0x87,"ˆ":0x88,"‰":0x89,"Š":0x8a,"‹":0x8b,"Œ":0x8c,"Ž":0x8e,"‘":0x91,"’":0x92,"“":0x93,"”":0x94,"•":0x95,"–":0x96,"—":0x97,"˜":0x98,"™":0x99,"š":0x9a,"›":0x9b,"œ":0x9c,"ž":0x9e,"Ÿ":0x9f};
        return Array.from(value).map(ch=>{
          const code=ch.codePointAt(0);
          if(special[ch]!==undefined)return special[ch];
          if(code>=32&&code<=126)return code;
          if(code>=160&&code<=255)return code;
          return 63;
        });
      };
      const hexText = value => cp1252(value).map(byte=>byte.toString(16).padStart(2,"0")).join("").toUpperCase();
      const wrap = (value,max=31) => {
        const words=String(value||"").split(/\s+/);const out=[];let line="";
        for(const word of words){if(!word)continue;const next=line?line+" "+word:word;if(next.length>max&&line){out.push(line);line=word;}else line=next;}
        if(line)out.push(line);return out.length?out:[""];
      };
      const rows=[
        {text:"IMPASTO - CUCINA",size:12,bold:true,align:"center",gap:7},
        {text:"TAVOLO "+ticketPreview.tableNumber,size:22,bold:true,align:"center",gap:5},
        {text:new Date(ticketPreview.sentAt).toLocaleString("it-IT",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"}),size:9,align:"center",gap:3},
        {text:"Cameriere: "+(ticketPreview.waiterName||"-"),size:9,align:"center",gap:8},
        {rule:true,gap:9}
      ];
      ticketPreview.lines.forEach(line=>{
        rows.push({text:line.quantity+" x "+line.name,size:12,bold:true,gap:4});
        if(line.notes)wrap("NOTE: "+line.notes,34).forEach(text=>rows.push({text,size:9,bold:true,gap:2}));
        rows.push({gap:5});
      });
      rows.push({rule:true,gap:7},{text:"NUOVA COMANDA",size:10,bold:true,align:"center",gap:0});
      const pageWidth=226.77, margin=12, usable=pageWidth-margin*2;
      const totalHeight=rows.reduce((sum,row)=>sum+(row.size||0)+(row.gap||0)+(row.rule?1:0),0)+margin*2+10;
      let y=totalHeight-margin;
      const commands=["BT","/F1 10 Tf"];
      rows.forEach(row=>{
        y-=row.gap||0;
        if(row.rule){y-=1;commands.push("0.5 w "+margin.toFixed(2)+" "+y.toFixed(2)+" m "+(pageWidth-margin).toFixed(2)+" "+y.toFixed(2)+" l S");return;}
        if(!row.text)return;
        y-=(row.size||10);
        const textWidth=cp1252(row.text).length*(row.size||10)*0.52;
        const x=row.align==="center"?Math.max(margin,(pageWidth-textWidth)/2):margin;
        commands.push("/F1 "+(row.size||10)+" Tf 1 0 0 1 "+x.toFixed(2)+" "+y.toFixed(2)+" Tm <"+hexText(row.text)+"> Tj");
      });
      commands.push("ET");
      const stream=commands.join("\n");
      const objects=[
        "<< /Type /Catalog /Pages 2 0 R >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+pageWidth.toFixed(2)+" "+totalHeight.toFixed(2)+"] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
        "<< /Length "+new TextEncoder().encode(stream).length+" >>\nstream\n"+stream+"\nendstream"
      ];
      let pdf="%PDF-1.4\n";const offsets=[0];
      objects.forEach((obj,index)=>{offsets.push(new TextEncoder().encode(pdf).length);pdf+=(index+1)+" 0 obj\n"+obj+"\nendobj\n";});
      const xref=new TextEncoder().encode(pdf).length;
      pdf+="xref\n0 "+(objects.length+1)+"\n0000000000 65535 f \n";
      offsets.slice(1).forEach(offset=>pdf+=String(offset).padStart(10,"0")+" 00000 n \n");
      pdf+="trailer\n<< /Size "+(objects.length+1)+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF";
      const file=new File([new TextEncoder().encode(pdf)],"comanda-tavolo-"+ticketPreview.tableNumber+".pdf",{type:"application/pdf"});
      const url=URL.createObjectURL(file);
      setTicketPdfUrl(url);
      try{
        if(navigator.share&&navigator.canShare&&navigator.canShare({files:[file]})){
          await navigator.share({files:[file],title:"Comanda cucina"});
          return;
        }
      }catch(error){
        if(error?.name==="AbortError")return;
      }
      // Non forziamo un download invisibile: su iOS installato può essere ignorato.
      // Mostriamo un link esplicito che l'utente può aprire per visualizzare il PDF.
      setNotice("PDF pronto. Tocca «Apri PDF per stampare» qui sotto.");
      return;
    }
    const printWindow=window.open("","_blank","width=420,height=640");
    if(!printWindow){setNotice("Consenti i popup per stampare la comanda.");return;}
    printWindow.onafterprint=()=>printWindow.close();
    printWindow.document.open();
    printWindow.document.write(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Comanda cucina</title><style>
      @page{size:80mm auto;margin:0}
      *{box-sizing:border-box}
      html,body{margin:0;padding:0;width:72mm;min-width:72mm;background:#fff;color:#000;font-family:Arial,Helvetica,sans-serif}
      body{margin:0 auto;padding:2mm 0}
      .kitchen-ticket-print{display:block;width:72mm;max-width:72mm;margin:0;padding:0;background:#fff;color:#000;font-family:Arial,Helvetica,sans-serif}
      .print-brand{text-align:center;font-size:12pt;font-weight:900;letter-spacing:.7px;margin:0 0 2mm}
      .print-table{text-align:center;font-size:23pt;line-height:1.05;font-weight:900;margin:3mm 0 1.5mm;overflow-wrap:anywhere}
      .print-date,.print-waiter{text-align:center;font-size:9pt;line-height:1.3;margin-top:1mm}
      hr{border:0;border-top:1px dashed #000;margin:3mm 0}
      .print-line{display:block;width:100%;margin:0 0 3mm;padding:0;font-size:13pt;line-height:1.2;font-weight:700;overflow-wrap:anywhere;word-break:normal;break-inside:avoid}
      .print-line strong{display:block;width:100%;font-size:14pt;line-height:1.2;font-weight:900;overflow-wrap:anywhere}
      .print-note{margin-top:1.5mm;font-size:10pt;line-height:1.25;font-weight:700;white-space:pre-wrap;overflow-wrap:anywhere}
      .print-footer{text-align:center;font-size:10pt;font-weight:900;border-top:1px dashed #000;padding-top:2.5mm;margin-top:2mm}
    </style></head><body>${ticket.outerHTML}</body></html>`);
    printWindow.document.close();
    printWindow.focus();
    window.setTimeout(()=>{if(!printWindow.closed)printWindow.print();},500);
  };

  const updateKitchen=async(item,status)=>{
    const {error}=await supabase.from("order_items").update({kitchen_status:status}).eq("id",item.id);
    if(error)setNotice(error.message);else await refresh();
  };
  const completeKitchenOrder=async(orderId)=>{
    const pending=items.filter(i=>i.order_id===orderId&&i.sent_at&&!["ready","served","cancelled"].includes(i.kitchen_status));
    if(!pending.length)return;
    const {error}=await supabase.from("order_items").update({kitchen_status:"ready"}).in("id",pending.map(i=>i.id));
    if(error)setNotice(error.message);else{setNotice("Comanda completata e rimossa dalla preparazione.");await refresh();}
  };
  const inviteAdmin=async()=>{
    const emailValue=adminEmail.trim().toLowerCase();
    const nameValue=adminName.trim();
    if(!emailValue||!nameValue)return;
    setLoading(true);
    const {data,error}=await supabase.functions.invoke("invite-admin",{body:{email:emailValue,display_name:nameValue}});
    setLoading(false);
    if(error){setNotice(error.message||"Impossibile invitare il nuovo amministratore.");return;}
    if(data?.error){setNotice(data.error);return;}
    setModal(null);setAdminEmail("");setAdminName("");
    setNotice(`Invito amministratore inviato a ${emailValue}.`);
  };
  const saveStaff=async()=>{
    const payload={display_name:draft.display_name?.trim(),role:draft.role||"waiter",is_active:draft.is_active!==false};
    const query=modal==="staff-edit"?supabase.from("staff_profiles").update(payload).eq("id",draft.id):supabase.from("staff_profiles").insert({...payload,restaurant_id:restaurantId,created_by:session.user.id});
    const {error}=await query;
    if(error)setNotice(error.message);else{setModal(null);setDraft({});await refresh();}
  };
  const approveStaff=async person=>{
    const {error}=await supabase.rpc("admin_approve_staff",{p_staff_profile_id:person.id});
    if(error)setNotice(error.message);else{setNotice(`Account di ${person.display_name} approvato.`);await refresh();}
  };
  const deactivateStaff=async person=>{
    if(!confirm(`Revocare definitivamente l’accesso a ${person.display_name}? L’account verrà eliminato e non potrà più accedere.`))return;
    const {data,error}=await supabase.functions.invoke("revoke-staff-access",{body:{staff_profile_id:person.id}});
    if(error||data?.error){setNotice(data?.error||error?.message||"Impossibile revocare l’accesso.");return;}
    setNotice(`Accesso revocato per ${person.display_name}.`);await refresh();
  };
  const saveTable=async()=>{
    const payload={restaurant_id:restaurantId,table_number:Number(draft.table_number),seats:Number(draft.seats||4),is_active:true};
    const query=modal==="table-edit"?supabase.from("dining_tables").update(payload).eq("id",draft.id):supabase.from("dining_tables").insert(payload);
    const {error}=await query;if(error)setNotice(error.message);else{setModal(null);setDraft({});await refresh();}
  };
  const deactivateTable=async table=>{
    if(orderForTable(table.id)){setNotice("Non puoi disattivare un tavolo con una comanda aperta.");return;}
    if(!confirm(`Disattivare il tavolo ${table.table_number}?`))return;
    const {error}=await supabase.from("dining_tables").update({is_active:false}).eq("id",table.id);
    if(error)setNotice(error.message);else await refresh();
  };
  const editItemQty=async(item,delta)=>{
    const next=item.quantity+delta;
    if(next<=0){const {error}=await supabase.from("order_items").update({kitchen_status:"cancelled"}).eq("id",item.id);if(error)setNotice(error.message);}
    else {const {error}=await supabase.from("order_items").update({quantity:next}).eq("id",item.id);if(error)setNotice(error.message);}
    await refresh();
  };
  const addMenuItem=async()=>{
    const payload={restaurant_id:restaurantId,category_id:draft.category_id||null,name:draft.name,description:draft.description||"",price:Number(draft.price||0),sort_order:products.length};
    const {error}=await supabase.from("menu_items").insert(payload);
    if(error)setNotice(error.message);else {setModal(null);setDraft({});await refresh();}
  };
  const saveInlinePrice=async(p)=>{
    const value=Number(editingPriceValue.replace(",","."));
    if(editingPriceValue.trim()===""||!Number.isFinite(value)||value<0){setNotice("Inserisci un prezzo valido.");return;}
    const {error}=await supabase.from("menu_items").update({price:value}).eq("id",p.id).eq("restaurant_id",restaurantId);
    if(error){setNotice(error.message);return;}
    setProducts(current=>current.map(item=>item.id===p.id?{...item,price:value}:item));
    setEditingPriceId(null);setEditingPriceValue("");setNotice("Prezzo aggiornato.");
  };
  const saveMenuItem=async()=>{
    const price=Number(draft.price);
    if(!draft.name?.trim()||draft.price===""||!Number.isFinite(price)||price<0){setNotice("Inserisci un nome e un prezzo valido.");return;}
    const payload={category_id:draft.category_id||null,name:draft.name.trim(),description:draft.description||"",price};
    const {error}=await supabase.from("menu_items").update(payload).eq("id",draft.id).eq("restaurant_id",restaurantId);
    if(error)setNotice(error.message);else {setModal(null);setDraft({});setNotice("Prodotto aggiornato.");await refresh();}
  };
  const saveCategory=async()=>{
    const {error}=await supabase.from("menu_categories").insert({restaurant_id:restaurantId,name:draft.name.trim(),sort_order:categories.length*10});
    if(error)setNotice(error.message);else {setModal(null);setDraft({});await refresh();}
  };
  const saveCategoryEdit=async()=>{
    const name=draft.name?.trim();
    if(!name){setNotice("Inserisci un nome per la categoria.");return;}
    const {error}=await supabase.from("menu_categories").update({name}).eq("id",draft.id).eq("restaurant_id",restaurantId);
    if(error)setNotice(error.message);else{setModal(null);setDraft({});setNotice("Nome categoria aggiornato.");await refresh();}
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
  const clearTable=async()=>{
    if(!isAdmin||!selectedTable)return;
    const label=selectedTable.table_number;
    if(!confirm(`Svuotare il Tavolo ${label}? Tutti gli articoli e la comanda aperta verranno rimossi senza registrare un incasso. L’operazione non è reversibile.`))return;
    setLoading(true);
    const {error}=await supabase.rpc("admin_clear_table",{p_table_id:selectedTable.id});
    setLoading(false);
    if(error){setNotice(error.message);return;}
    setSelectedTable(null);setSelectedOrder(null);setCart([]);setNotice(`Tavolo ${label} svuotato e liberato. Nessun incasso registrato.`);
    await refresh();
  };

  const payAndClose=async()=>{
    if(!currentOrder||due<=0)return;
    const {data,error}=await supabase.rpc("pay_order",{p_order_id:currentOrder.id,p_method:draft.method||"cash"});
    if(error){setNotice(error.message);return;}
    setNotice(`Conto saldato: ${money(data?.amount||due)}. Scontrino salvato nello storico.`);
    setSelectedTable(null);setSelectedOrder(null);setDraft({});await refresh();
  };

  const closeDay=async()=>{
    const today=new Date().toLocaleDateString("en-CA");
    if(!confirm("Confermi la chiusura contabile di oggi? Verranno salvati saldo totale e suddivisione per metodo di pagamento. La chiusura non sarà modificabile."))return;
    setLoading(true);
    const {error}=await supabase.rpc("close_business_day",{p_business_date:today});
    setLoading(false);
    if(error){setNotice(error.message);return;}
    setSelectedLedgerDate(today);setNotice("Giornata chiusa e registrata nel calendario contabile.");await refresh();
  };

  const reopenDay=async()=>{
    if(!isAdmin)return;
    const label=new Date(selectedLedgerDate+"T12:00:00").toLocaleDateString("it-IT",{day:"numeric",month:"long",year:"numeric"});
    if(!confirm(`Riaprire la giornata del ${label}? La chiusura contabile verrà rimossa, ma pagamenti e scontrini resteranno intatti.`))return;
    setLoading(true);
    const {error}=await supabase.rpc("reopen_business_day",{p_business_date:selectedLedgerDate});
    setLoading(false);
    if(error){setNotice(error.message);return;}
    setNotice(`Giornata del ${label} riaperta. Puoi registrare nuovi incassi.`);
    await refresh();
  };

  const deleteReceipt=async(order,amount)=>{
    if(!isAdmin)return;
    if(!confirm(`Eliminare definitivamente lo scontrino del Tavolo ${order.dining_tables?.table_number||"—"} da ${money(amount)}? Verranno eliminati anche i relativi pagamenti e i dettagli dell’ordine. L’operazione non è reversibile.`))return;
    setLoading(true);
    const {error}=await supabase.rpc("admin_delete_closed_order",{p_order_id:order.id});
    setLoading(false);
    if(error){setNotice(error.message);return;}
    setExpandedReceipt(null);
    setNotice("Scontrino e relativi incassi eliminati.");
    await refresh();
  };

  if(!supabaseUrl||!supabaseKey||!restaurantId)return <SetupMissing/>;
  if(authLoading)return <div className="center-screen"><div className="loader"/><span>Caricamento ImpastoDesk…</span></div>;
  if(inviteFlow&&session)return <div className="auth-wrap"><div className="auth-card"><div className="brand-mark">I</div><div className="eyebrow">ATTIVAZIONE ACCOUNT</div><h1>Crea la tua password</h1><p className="muted">L’invito è stato verificato. Scegli una password per accedere a ImpastoDesk.</p><form onSubmit={completeAdminInvite} className="stack"><label>Nuova password<input type="password" value={invitePassword} onChange={e=>setInvitePassword(e.target.value)} required minLength={8} autoComplete="new-password" placeholder="Almeno 8 caratteri"/></label><label>Conferma password<input type="password" value={invitePasswordConfirm} onChange={e=>setInvitePasswordConfirm(e.target.value)} required minLength={8} autoComplete="new-password" placeholder="Ripeti la password"/></label>{authError&&<div className="error">{authError}</div>}<button className="primary full" type="submit" disabled={loading}>{loading?"Salvataggio…":"Attiva account"}</button></form></div></div>;
  if(!session)return <div className="auth-wrap"><div className="auth-card"><div className="brand-mark">I</div><div className="eyebrow">GESTIONALE RISTORANTE</div><h1>ImpastoDesk</h1><p className="muted">{authMode==="signup"?"Crea il tuo account personale: l’accesso sarà attivato dopo l’approvazione dell’amministratore.":"Accedi con le credenziali personali."}</p>{authMode==="signup"?<form onSubmit={signUp} className="stack"><label>Nome e cognome<input value={displayName} onChange={e=>setDisplayName(e.target.value)} required minLength={2} placeholder="Nome completo"/></label><label>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required placeholder="nome@esempio.it"/></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required minLength={8} autoComplete="new-password" placeholder="Almeno 8 caratteri"/></label><label>Ruolo<select value={requestedRole} onChange={e=>setRequestedRole(e.target.value)}><option value="waiter">Cameriere</option><option value="kitchen">Cuoco / Cucina</option></select></label>{authError&&<div className="error">{authError}</div>}<button className="primary full" type="submit">Invia richiesta di registrazione</button></form>:<form onSubmit={signIn} className="stack"><label>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required placeholder="nome@esempio.it"/></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required placeholder="Password"/></label>{authError&&<div className="error">{authError}</div>}<button className="primary full" type="submit">Accedi</button></form>}{notice&&<div className="success" style={{marginTop:12}}>{notice}</div>}<button className="text-button" onClick={()=>{setAuthMode(authMode==="signup"?"login":"signup");setAuthError("");setNotice("");}}>{authMode==="signup"?"Hai già un account? Accedi":"Sei un dipendente? Registrati"}</button><p className="tiny muted">Camerieri e cucina possono accedere solo dopo l’approvazione dell’amministratore.</p></div></div>;
  if(!profile)return <div className="auth-wrap"><div className="auth-card"><div className="brand-mark">I</div><h1>{staffPending?"Richiesta in attesa":"Accesso non abilitato"}</h1><p className="muted">{staffPending?"La registrazione è stata ricevuta. L’amministratore deve approvare il tuo account prima che tu possa entrare in ImpastoDesk.":"Non è stato possibile attivare questo account. Contatta l’amministratore del ristorante."}</p>{authError&&<div className="error">{authError}</div>}<button className="secondary full" onClick={logout}>Esci</button></div></div>;

  const isAdmin=profile.role==="admin";
  const canTakeOrders=isAdmin||profile.role==="waiter";
  const nav = profile.role==="kitchen"
    ? [{id:"kitchen",label:"Cucina",icon:ChefHat}]
    : profile.role==="waiter"
      ? [{id:"tables",label:"Tavoli",icon:Utensils},{id:"menu",label:"Menu",icon:ReceiptText}]
      : profile.role==="cashier"
        ? [{id:"tables",label:"Tavoli",icon:Wallet},{id:"menu",label:"Menu",icon:Utensils},{id:"cash",label:"Incassi",icon:ReceiptText}]
        : [{id:"tables",label:"Tavoli",icon:LayoutDashboard},{id:"kitchen",label:"Cucina",icon:ChefHat},{id:"menu",label:"Menu",icon:Utensils},{id:"cash",label:"Incassi",icon:Wallet},{id:"staff",label:"Staff",icon:Users}];

  return <div className="app-shell">
    <aside className="sidebar"><div className="brand"><div className="brand-mark small">I</div><div><b>ImpastoDesk</b><span>GESTIONALE</span></div></div>
      <div className="restaurant-chip"><span className="online-dot"/><span>Impasto · Servizio attivo</span></div>
      <div className="nav-label">WORKSPACE</div>{nav.map(n=><button key={n.id} className={`nav-item ${active===n.id?"active":""}`} onClick={()=>{setActive(n.id);setSelectedTable(null);setSelectedOrder(null);setCart([]);}}><n.icon size={18}/>{n.label}</button>)}
      <div className="sidebar-bottom"><div className="user-chip"><div className="avatar">{(profile.display_name||"U").slice(0,1).toUpperCase()}</div><div><b>{profile.display_name||session.user.email}</b><span>{roleNames[profile.role]}</span></div></div><button className="nav-item" onClick={logout}><LogOut size={18}/>Esci</button></div>
    </aside>
    <main className="main">
      <header className="topbar"><div><div className="eyebrow">IMPASTO · GESTIONE RISTORANTE</div><h2>{active==="tables"?"Tavoli e ordini":active==="kitchen"?"Pass cucina":active==="staff"?"Gestione staff":active==="cash"?"Storico pagamenti":active==="settings"?"Impostazioni":"Menu e ordinazioni"}</h2></div><div className="top-actions"><span className="live-pill"><i/> Sincronizzato</span><button className="icon-btn" onClick={refresh} title="Aggiorna"><RefreshCw size={17}/></button><div className="avatar">{(profile.display_name||"U").slice(0,1).toUpperCase()}</div></div></header>
      {notice&&<div className="notice" onClick={()=>setNotice("")}><span>{notice}</span><button><X size={14}/></button></div>}
      {active==="tables"&&<div className="content-grid">
        <section className="panel tables-panel"><div className="section-head"><div><h3>{profile.role==="waiter"?"Seleziona un tavolo":"Situazione sala"}</h3><p className="muted">Seleziona un tavolo per aprire il conto e gestire le comande.</p></div><span className="count-chip">{tables.length} tavoli</span></div>
          {isAdmin&&<><div className="table-admin-actions"><button className="secondary compact" onClick={()=>{setDraft({table_number:tables.length+1,seats:4});setModal("table");}}><Plus size={14}/> Nuovo tavolo</button></div><div className="settings-card" style={{marginTop:14,marginBottom:14}}><div><b>Stampa automatica in cucina</b><p className="muted">Attiva per inoltrare automaticamente al tablet Android le comande inviate dai camerieri. Il tablet deve restare acceso con RawBT configurato.</p><span className={autoPrintEnabled?"status-ok":"status-muted"}>{autoPrintEnabled?"Attiva per tutto il ristorante":"Disattivata"}</span></div><div style={{display:"flex",gap:8,flexWrap:"wrap"}}>{hasNativePrinterBridge&&<button className="secondary compact" onClick={testRawBt}>Prova collegamento stampante</button>}<button className={autoPrintEnabled?"secondary":"primary"} disabled={loading} onClick={toggleAutoPrint}>{autoPrintEnabled?"Disattiva":"Attiva stampa automatica"}</button></div></div></>}
          <div className="legend"><span><i className="free"/>Libero</span><span><i className="busy"/>Occupato</span><span><i className="ready"/>Pronto</span></div>
          <div className="table-grid">{tables.map(t=>{const o=orderForTable(t.id);const its=o?items.filter(i=>i.order_id===o.id&&i.kitchen_status!=="cancelled"):[];const ready=its.length>0&&its.every(i=>i.kitchen_status==="ready"||i.kitchen_status==="served");return <div className={`table-wrap ${selectedTable?.id===t.id?"selected":""}`} key={t.id}><button className={`table-tile ${o?(ready?"is-ready":"is-busy"):"is-free"}`} onClick={()=>openTable(t)}><span className="table-icon"><Utensils size={18}/></span><b>{t.table_number}</b><span className="table-state">{o?ready?"Pronto":"Occupato":"Libero"}</span>{o&&<span className="table-sum">{money(its.reduce((s,i)=>s+i.unit_price*i.quantity,0))}</span>}</button>{isAdmin&&<div className="table-tools"><button onClick={()=>{setDraft({...t});setModal("table-edit");}}><Pencil size={12}/></button><button onClick={()=>deactivateTable(t)}><Trash2 size={12}/></button></div>}</div>})}</div>
        </section>
        <section className="panel order-panel">
          {!selectedTable?<div className="empty-state"><div className="empty-icon"><ReceiptText size={28}/></div><h3>Nessun tavolo selezionato</h3><p>Scegli un tavolo dalla sala per visualizzare il conto o inserire una nuova comanda.</p></div>:
          <><div className="section-head"><div><div className="eyebrow">DETTAGLIO TAVOLO</div><h3>Tavolo {selectedTable.table_number}</h3><p className="muted">{currentOrder?"Conto aperto":"Nessun conto aperto"}</p></div><button className="icon-btn" onClick={()=>{setSelectedTable(null);setSelectedOrder(null);setCart([]);}}><X size={17}/></button></div>
            {currentOrder&&<div className="audit-strip"><span>Creato da: <b>{currentOrder.opened_by_name||"—"}</b></span>{currentOrder.last_modified_by_name&&<span>Ultima modifica: <b>{currentOrder.last_modified_by_name}</b></span>}</div>}
            {currentItems.length>0?<div className="order-lines">{currentItems.map(i=><div className="order-line" key={i.id}><div className="line-main"><b>{i.quantity} × {i.item_name}</b><span>{i.notes||" "}{i.added_by_name? ` · aggiunto da ${i.added_by_name}`:""}{i.modified_by_name? ` · modificato da ${i.modified_by_name}`:""}</span></div><div className="line-end"><b>{money(i.unit_price*i.quantity)}</b>{isAdmin&&<div className="qty"><button onClick={()=>editItemQty(i,-1)}><Minus size={12}/></button><button onClick={()=>editItemQty(i,1)}><Plus size={12}/></button></div>}</div></div>)}</div>:<div className="empty-inline">Ancora nessuna ordinazione per questo tavolo.</div>}
            {cart.length>0&&<div className="cart-box"><div className="eyebrow">NUOVA COMANDA</div>{cart.map(x=><div className="cart-product" key={x.cartKey}><div className="order-line"><div className="line-main"><b>{x.name}</b><span>{money(x.price)} cad.</span></div><div className="qty"><button onClick={()=>updateCartLineQty(x.cartKey,-1)}><Minus size={13}/></button><b>{x.quantity}</b><button onClick={()=>updateCartLineQty(x.cartKey,1)}><Plus size={13}/></button></div></div><input className="cart-product-note" aria-label={`Note per ${x.name}`} value={x.notes||""} onChange={e=>updateCartNote(x.cartKey,e.target.value)} placeholder="Aggiungi una nota per questo prodotto…"/></div>)}</div>}
            <div className="total-box"><span>Totale ordine</span><b>{money(total+cart.reduce((s,x)=>s+x.price*x.quantity,0))}</b></div>
            <div className="order-actions"><button className="secondary" onClick={()=>setActive("menu")}><Plus size={16}/> Aggiungi prodotti</button>}{cart.length>0&&<button className="primary" disabled={loading} onClick={sendOrder}><Send size={16}/> Invia in cucina</button>}</div>
            {profile.role!=="waiter"&&currentOrder&&<div className="payment-box"><div className="payment-row"><span>Pagato</span><b>{money(paid)}</b></div><div className="payment-row due"><span>Da pagare</span><b>{money(due)}</b></div><select value={draft.method||"cash"} onChange={e=>setDraft({...draft,method:e.target.value})}><option value="cash">Contanti</option><option value="card">Carta</option><option value="other">Altro</option></select><button className="primary full" disabled={due<=0||loading} onClick={payAndClose}><CircleDollarSign size={17}/> Incassa e libera tavolo</button></div>}
            {isAdmin&&<button className="secondary full" style={{marginTop:10}} disabled={loading} onClick={clearTable}><Trash2 size={16}/> Svuota tavolo senza incassare</button>}
          </>}
        </section>
      </div>}
      {active==="settings"&&isAdmin&&<div className="panel menu-panel"><div className="section-head"><div><h3>Impostazioni di stampa</h3><p className="muted">Controlla la stampa automatica delle comande per tutto il ristorante.</p></div></div><div className="settings-card"><div><b>Stampa automatica in cucina</b><p className="muted">Quando è attiva, ogni comanda inviata da un cameriere viene inoltrata dal tablet Android della cucina a RawBT e stampata sulla NETUM NT-806. I camerieri non devono selezionare la stampante.</p><span className={autoPrintEnabled?"status-ok":"status-muted"}>{autoPrintEnabled?"Attiva per tutto il ristorante":"Disattivata"}</span></div><button className={autoPrintEnabled?"secondary":"primary"} disabled={loading} onClick={toggleAutoPrint}>{autoPrintEnabled?"Disattiva stampa automatica":"Attiva stampa automatica"}</button></div><p className="tiny muted">Il tablet della cucina deve restare acceso, collegato alla rete IMPASTO e con RawBT installato.</p></div>}
      {active==="staff"&&isAdmin&&<div className="panel menu-panel"><div className="section-head"><div><h3>Richieste e account del personale</h3><p className="muted">I dipendenti si registrano con email e password. Solo dopo la tua approvazione possono entrare.</p></div><button className="secondary" onClick={()=>{setAdminEmail("");setAdminName("");setModal("admin");}}><Plus size={15}/> Nuovo amministratore</button></div><div className="staff-admin-list">{staffProfiles.filter(person=>person.approval_status!=="revoked"&&(person.email||person.auth_user_id)).map(person=><div className="staff-admin-row" key={person.id}><div><b>{person.display_name}</b><span>{person.role==="waiter"?"Cameriere":"Cucina"} · {person.email||"Email non disponibile"} · {person.approval_status==="pending"?"In attesa":person.approval_status==="approved"&&person.is_active?"Approvato":"Accesso revocato"}</span></div><div className="inline-actions">{person.approval_status==="pending"&&<button className="primary compact" onClick={()=>approveStaff(person)}>Approva</button>}{person.approval_status==="approved"&&person.is_active&&<button className="icon-btn danger-ghost" title="Revoca accesso" onClick={()=>deactivateStaff(person)}><Trash2 size={15}/></button>}</div></div>)}{staffProfiles.filter(person=>person.approval_status!=="revoked"&&(person.email||person.auth_user_id)).length===0&&<div className="empty-inline">Nessuna richiesta di registrazione al momento.</div>}</div></div>}
      {active==="cash"&&(isAdmin||profile.role==="cashier")&&<div className="cash-page"><div className="cash-summary-grid"><div className="cash-total-card"><span>Incasso complessivo · tutti i tavoli</span><strong>{money(payments.reduce((sum,p)=>sum+Number(p.amount),0))}</strong><small>Totale storico di tutti i pagamenti registrati</small></div><div className="cash-method-card"><span>Incasso di oggi</span><b>{money(payments.filter(p=>new Date(p.paid_at).toDateString()===new Date().toDateString()).reduce((sum,p)=>sum+Number(p.amount),0))}</b></div><div className="cash-method-card"><span>Scontrini saldati</span><b>{closedOrders.filter(o=>payments.some(p=>p.order_id===o.id)).length}</b></div><div className="cash-method-card"><span>Media per scontrino</span><b>{money(closedOrders.filter(o=>payments.some(p=>p.order_id===o.id)).length?payments.reduce((sum,p)=>sum+Number(p.amount),0)/closedOrders.filter(o=>payments.some(p=>p.order_id===o.id)).length:0)}</b></div></div><section className="panel ledger-calendar"><div className="section-head"><div><h3>Calendario contabile</h3><p className="muted">Gli incassi si accumulano durante il giorno. A fine servizio chiudi la giornata per fissare il saldo nel calendario.</p></div><div className="inline-actions"><button className="primary" onClick={closeDay} disabled={loading||dailyClosings.some(d=>d.business_date===new Date().toLocaleDateString("en-CA"))}>{dailyClosings.some(d=>d.business_date===new Date().toLocaleDateString("en-CA"))?"Giornata chiusa":"Chiudi la giornata"}</button>{isAdmin&&dailyClosings.some(d=>d.business_date===selectedLedgerDate)&&<button className="secondary" onClick={reopenDay} disabled={loading}>Riapri giornata</button>}</div></div><div className="ledger-month-nav"><button className="secondary compact" onClick={()=>setCalendarMonth(m=>new Date(m.getFullYear(),m.getMonth()-1,1))}>‹</button><b>{calendarMonth.toLocaleDateString("it-IT",{month:"long",year:"numeric"})}</b><button className="secondary compact" onClick={()=>setCalendarMonth(m=>new Date(m.getFullYear(),m.getMonth()+1,1))}>›</button></div><div className="ledger-grid">{["Lun","Mar","Mer","Gio","Ven","Sab","Dom"].map(d=><span className="ledger-weekday" key={d}>{d}</span>)}{Array.from({length:(calendarMonth.getDay()+6)%7},(_,i)=><span className="ledger-empty" key={"e"+i}/>)}{Array.from({length:new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()+1,0).getDate()},(_,i)=>{const day=i+1;const date=`${calendarMonth.getFullYear()}-${String(calendarMonth.getMonth()+1).padStart(2,"0")}-${String(day).padStart(2,"0")}`;const entry=dailyClosings.find(d=>d.business_date===date);return <button key={date} className={`ledger-day ${entry?"has-closing":""} ${selectedLedgerDate===date?"selected":""}`} onClick={()=>setSelectedLedgerDate(date)}><b>{day}</b>{entry&&<small>{money(entry.total_amount)}</small>}</button>})}</div>{(()=>{const entry=dailyClosings.find(d=>d.business_date===selectedLedgerDate);const isToday=selectedLedgerDate===new Date().toLocaleDateString("en-CA");const live=payments.filter(p=>new Date(p.paid_at).toLocaleDateString("en-CA")===selectedLedgerDate);const sum=live.reduce((a,p)=>a+Number(p.amount),0);const cash=live.filter(p=>p.method==="cash").reduce((a,p)=>a+Number(p.amount),0);const card=live.filter(p=>p.method==="card").reduce((a,p)=>a+Number(p.amount),0);const other=live.filter(p=>!["cash","card"].includes(p.method)).reduce((a,p)=>a+Number(p.amount),0);return <div className="ledger-selected"><div className="ledger-selected-head"><b>{new Date(selectedLedgerDate+"T12:00:00").toLocaleDateString("it-IT",{weekday:"long",day:"numeric",month:"long",year:"numeric"})}</b><span className={entry?"ledger-status-closed":"ledger-status-open"}>{entry?"Giornata chiusa":isToday?"In corso":"Nessuna chiusura registrata"}</span></div><div className="ledger-totals"><div><span>Totale</span><b>{money(entry?.total_amount??sum)}</b></div><div><span>Contanti</span><b>{money(entry?.cash_amount??cash)}</b></div><div><span>Carta</span><b>{money(entry?.card_amount??card)}</b></div><div><span>Altro</span><b>{money(entry?.other_amount??other)}</b></div></div><small>{entry?`Chiusura registrata il ${new Date(entry.closed_at).toLocaleString("it-IT")}`:`${live.length} pagamenti registrati · ${isToday?"saldo provvisorio della giornata corrente":"nessuna chiusura salvata per questa data"}`}</small></div>})()}</section><section className="panel cash-transactions"><div className="section-head"><div><h3>Storico scontrini</h3><p className="muted">Apri ogni pagamento per rivedere prodotti, quantità, prezzi e note dell’ordine.</p></div><span className="count-chip">{closedOrders.filter(o=>payments.some(p=>p.order_id===o.id)).length} conti saldati</span></div><div className="cash-table">{closedOrders.filter(o=>payments.some(p=>p.order_id===o.id)).map(order=>{const receiptPayments=payments.filter(p=>p.order_id===order.id);const receiptTotal=receiptPayments.reduce((sum,p)=>sum+Number(p.amount),0);const lastPaid=receiptPayments.reduce((latest,p)=>!latest||new Date(p.paid_at)>new Date(latest.paid_at)?p:latest,null);const receiptItems=items.filter(i=>i.order_id===order.id&&i.kitchen_status!=="cancelled");const isOpen=expandedReceipt===order.id;const methodLabel={cash:"Contanti",card:"Carta",other:"Altro"};return <div className="receipt-entry" key={order.id}><div className="cash-row"><div><b>Scontrino · Tavolo {order.dining_tables?.table_number||"—"}</b><span>{new Date(lastPaid?.paid_at||order.closed_at).toLocaleString("it-IT",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit",second:"2-digit"})} · {receiptPayments.map(p=>methodLabel[p.method]||p.method).join(" + ")}</span></div><div className="receipt-row-end"><strong>{money(receiptTotal)}</strong><button className="secondary compact" onClick={()=>setExpandedReceipt(isOpen?null:order.id)}>{isOpen?"Chiudi":"Dettagli"}</button>{isAdmin&&<button className="icon-btn danger-ghost" title="Elimina scontrino e incasso" aria-label="Elimina scontrino e incasso" disabled={loading} onClick={()=>deleteReceipt(order,receiptTotal)}><Trash2 size={15}/></button>}</div></div>{isOpen&&<div className="receipt-detail"><div className="receipt-detail-title">Dettaglio ordine</div>{receiptItems.map(item=><div className="receipt-line" key={item.id}><div><b>{item.quantity} × {item.item_name}</b>{item.notes&&<span>{item.notes}</span>}</div><strong>{money(Number(item.unit_price)*Number(item.quantity))}</strong></div>)}<div className="receipt-total"><span>Totale scontrino</span><b>{money(receiptTotal)}</b></div><div className="receipt-payment-times">{receiptPayments.map(payment=><span key={payment.id}>Saldato il {new Date(payment.paid_at).toLocaleString("it-IT",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit",second:"2-digit"})} · {methodLabel[payment.method]||payment.method}: <b>{money(payment.amount)}</b></span>)}</div></div>}</div>})}{closedOrders.filter(o=>payments.some(p=>p.order_id===o.id)).length===0&&<div className="empty-inline">Non ci sono ancora pagamenti completati.</div>}</div></section></div>}
      {active==="menu"&&<div className="panel menu-panel"><div className="section-head"><div><h3>Menu digitale</h3><p className="muted">Categorie e prodotti sono modificabili. Le rimozioni li nascondono dal menu senza cancellare lo storico.</p></div>{isAdmin&&<div className="inline-actions"><button className="secondary" onClick={()=>{setDraft({});setModal("category");}}><Plus size={15}/> Categoria</button><button className="primary" onClick={()=>{setDraft({category_id:categories[0]?.id||"",price:""});setModal("product");}}><Plus size={15}/> Prodotto</button></div>}</div>
        <div className="menu-toolbar"><div className="searchbox"><Search size={16}/><input placeholder="Cerca un prodotto…" value={search} onChange={e=>setSearch(e.target.value)}/></div></div>
        <div className="category-accordion">{sortedCategories.map(cat=>{const list=products.filter(p=>p.category_id===cat.id&&p.name.toLowerCase().includes(search.toLowerCase())).sort((a,b)=>a.name.localeCompare(b.name,"it",{sensitivity:"base"}));const open=expandedCategory===cat.id;return <section className="category-section" key={cat.id}><button className="category-toggle" onClick={()=>setExpandedCategory(open?null:cat.id)}><span>{cat.name}</span><small>{list.length} prodotti</small><ChevronRight className={open?"turned":""} size={17}/></button>{open&&<div className="product-list">{list.map(p=><div className="product-row" key={p.id}><div className="product-symbol"><Utensils size={17}/></div><div className="product-info"><b>{p.name}</b><span>{p.description||cat.name}</span></div>{isAdmin&&editingPriceId===p.id?<div className="inline-price-edit"><input aria-label={`Nuovo prezzo per ${p.name}`} type="number" min="0" step="0.01" autoFocus value={editingPriceValue} onChange={e=>setEditingPriceValue(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")saveInlinePrice(p);if(e.key==="Escape"){setEditingPriceId(null);setEditingPriceValue("");}}}/><button className="icon-btn" title="Conferma prezzo" onClick={()=>saveInlinePrice(p)}><Check size={16}/></button><button className="icon-btn" title="Annulla" onClick={()=>{setEditingPriceId(null);setEditingPriceValue("");}}><X size={16}/></button></div>:isAdmin?<button className="product-price price-edit-trigger" title="Tocca per modificare il prezzo" onClick={()=>{setEditingPriceId(p.id);setEditingPriceValue(String(p.price));}}>{money(p.price)}</button>:<b className="product-price">{money(p.price)}</b>}{isAdmin&&<><button className="icon-btn" title="Modifica prodotto" onClick={()=>{setDraft({...p,price:String(p.price)});setModal("product-edit");}}><Pencil size={16}/></button><button className="icon-btn danger-ghost" title="Rimuovi prodotto" onClick={()=>removeProduct(p)}><Trash2 size={16}/></button></>}{canTakeOrders&&<div className="menu-qty"><button aria-label="Diminuisci quantità" disabled={!cartQty(p.id)} onClick={()=>removeLastCartProduct(p.id)}><Minus size={15}/></button><b>{cartQty(p.id)}</b><button aria-label="Aumenta quantità" onClick={()=>{if(!selectedTable){setNotice("Prima seleziona un tavolo dalla sezione Tavoli.");return;}addToCart(p);}}><Plus size={15}/></button><button className="product-note-trigger" onClick={()=>{if(!selectedTable){setNotice("Prima seleziona un tavolo dalla sezione Tavoli.");return;}if(!cartQty(p.id)){setNotice("Aggiungi prima il prodotto alla comanda, poi potrai inserire la nota.");return;}setDraft({noteProduct:p,note:cart.filter(line=>line.id===p.id).map(line=>line.notes).filter(Boolean).join(" · ")});setModal("product-note");}}><Pencil size={12}/> Nota</button></div>}</div>)}</div>}</section>})}{categories.length===0&&<div className="empty-inline">Nessuna categoria disponibile.</div>}</div>
        {canTakeOrders&&<div className="mobile-order-dock"><div className="dock-summary"><b>{cart.reduce((s,x)=>s+x.quantity,0)} prodotti</b><span>{selectedTable?"Tavolo "+selectedTable.table_number:"Seleziona un tavolo"}</span><strong>{money(cart.reduce((s,x)=>s+x.price*x.quantity,0))}</strong></div><div className="dock-actions">{!selectedTable?<button className="secondary full" onClick={()=>setActive("tables")}>Scegli tavolo</button>:<button className="primary full" disabled={!cart.length||loading} onClick={sendOrder}><Send size={16}/> Invia in cucina</button>}</div></div>}
        {profile.role!=="waiter"&&<div className="category-manage"><b>Categorie</b>{sortedCategories.map(c=><span className="category-manage-chip" key={c.id}>{c.name}{isAdmin&&<button title={`Modifica ${c.name}`} aria-label={`Modifica categoria ${c.name}`} onClick={()=>{setDraft({id:c.id,name:c.name});setModal("category-edit");}}><Pencil size={12}/></button>}<button title={`Rimuovi ${c.name}`} onClick={()=>removeCategory(c)}><X size={12}/></button></span>)}</div>}
      </div>}
      {active==="kitchen"&&<div className="kitchen-wrap"><div className="section-head"><div><h3>Comande da preparare</h3><p className="muted">Le nuove ordinazioni arrivano automaticamente da tutti i dispositivi.</p></div><div className="inline-actions">{isAndroidDevice&&autoPrintEnabled&&<span className="live-pill"><i/> Stampa automatica attiva</span>}<span className="count-chip">{activeOrders.filter(o=>["open","in_kitchen","ready"].includes(o.status)).length} tavoli attivi</span></div></div>
        <div className="kitchen-columns">{activeOrders.filter(o=>items.some(i=>i.order_id===o.id&&i.sent_at&&!["ready","served","cancelled"].includes(i.kitchen_status))).map(o=>{const t=tables.find(x=>x.id===o.table_id);const its=items.filter(i=>i.order_id===o.id&&i.sent_at&&!["ready","served","cancelled"].includes(i.kitchen_status));return <article className="ticket" key={o.id}><div className="ticket-head"><div><span className="eyebrow">COMANDA</span><h3>Tavolo {t?.table_number||"—"}</h3></div><span className="ticket-time"><Clock3 size={14}/>{new Date(its[0]?.sent_at||o.opened_at).toLocaleTimeString("it-IT",{hour:"2-digit",minute:"2-digit"})}</span></div><div className="ticket-items"><div className="ticket-waiter">Cameriere: {o.opened_by_name||"—"}</div>{its.map(i=><div className="ticket-item" key={i.id}><div><b>{i.quantity} × {i.item_name}</b>{i.added_by_name&&<span className="ticket-note">Inserito da {i.added_by_name}</span>}{i.notes&&<span className="ticket-note">{i.notes}</span>}</div><select value={i.kitchen_status} onChange={e=>updateKitchen(i,e.target.value)}><option value="pending">Da fare</option><option value="preparing">In preparazione</option><option value="ready">Pronto</option></select></div>)}</div><div className="ticket-footer"><span>{its.length} piatti da completare</span><button className="primary compact" onClick={()=>completeKitchenOrder(o.id)}>Comanda completata <Check size={14}/></button></div></article>})}{activeOrders.filter(o=>items.some(i=>i.order_id===o.id&&i.sent_at&&!["ready","served","cancelled"].includes(i.kitchen_status))).length===0&&<div className="empty-state wide"><div className="empty-icon"><ChefHat size={28}/></div><h3>Nessuna comanda in attesa</h3><p>Quando un cameriere invia un ordine, comparirà qui automaticamente.</p></div>}</div>
      </div>}
    </main>
    {ticketPreview&&<div className="ticket-preview-backdrop"><section className="ticket-preview-dialog"><div className="ticket-preview-actions no-print"><div><b>Comanda inviata</b><span>L’ordine è già stato registrato e inviato in cucina.</span></div><button className="icon-btn" onClick={()=>setTicketPreview(null)} aria-label="Chiudi"><X size={17}/></button></div><article className="kitchen-ticket-print"><div className="print-brand">IMPASTO · CUCINA</div><div className="print-table">TAVOLO {ticketPreview.tableNumber}</div><div className="print-date">{new Date(ticketPreview.sentAt).toLocaleString("it-IT",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"})}</div><div className="print-waiter">Cameriere: {ticketPreview.waiterName||"—"}</div><hr/>{ticketPreview.lines.map((line,index)=><div className="print-line" key={index}><strong>{line.quantity} × {line.name}</strong>{line.notes&&<div className="print-note">NOTE: {line.notes}</div>}</div>)}<div className="print-footer">NUOVA COMANDA</div></article><div className="ticket-preview-buttons no-print"><button className="secondary" onClick={()=>{setTicketPreview(null);setTicketPdfUrl("");}}>Continua senza stampare</button><button className="primary" onClick={printKitchenTicket}>Stampa comanda</button></div>{ticketPdfUrl&&<div className="ticket-pdf-fallback no-print"><p>Se non si è aperta automaticamente la condivisione, apri il PDF e usa il comando Condividi → Stampa.</p><a className="primary" href={ticketPdfUrl} target="_blank" rel="noreferrer">Apri PDF per stampare</a></div>}</section></div>}
    {modal&&<div className="modal-backdrop" onClick={()=>setModal(null)}><div className="modal" onClick={e=>e.stopPropagation()}><div className="section-head"><h3>{modal==="admin"?"Invita amministratore":modal==="product-note"?"Nota per "+(draft.noteProduct?.name||"prodotto"):modal==="product"?"Nuovo prodotto":modal==="product-edit"?"Modifica prodotto":modal==="category-edit"?"Modifica categoria":modal==="category"?"Nuova categoria":modal==="table"||modal==="table-edit"?"Gestione tavolo":"Profilo staff"}</h3><button className="icon-btn" onClick={()=>setModal(null)}><X size={17}/></button></div>{modal==="product-note"?<div className="stack"><p className="muted">La nota verrà applicata a tutti gli esemplari di questo prodotto già aggiunti alla comanda. Non verrà aggiunta una nuova unità.</p><label>Nota per {draft.noteProduct?.name}<textarea rows="4" value={draft.note||""} onChange={e=>setDraft({...draft,note:e.target.value})} placeholder="Es. senza funghi, cocktail analcolico, gin specifico…"/></label><button className="primary full" onClick={saveProductNote}>Salva nota sui prodotti selezionati</button></div>:modal==="admin"?<div className="stack"><p className="muted">Invieremo un’email per creare le credenziali. Il nuovo account avrà il ruolo amministratore.</p><label>Nome e cognome<input value={adminName} onChange={e=>setAdminName(e.target.value)} placeholder="Nome completo"/></label><label>Email<input type="email" value={adminEmail} onChange={e=>setAdminEmail(e.target.value)} placeholder="nome@esempio.it"/></label><button className="primary full" disabled={!adminName.trim()||!adminEmail.trim()||loading} onClick={inviteAdmin}>{loading?"Invio in corso…":"Invia invito amministratore"}</button></div>:modal==="staff"||modal==="staff-edit"?<div className="stack"><label>Nome e cognome<input value={draft.display_name||""} onChange={e=>setDraft({...draft,display_name:e.target.value})}/></label><label>Ruolo<select value={draft.role||"waiter"} onChange={e=>setDraft({...draft,role:e.target.value})}><option value="waiter">Cameriere</option><option value="kitchen">Cucina</option></select></label><button className="primary full" disabled={!draft.display_name?.trim()} onClick={saveStaff}>Salva profilo</button></div>:modal==="table"||modal==="table-edit"?<div className="stack"><label>Numero tavolo<input type="number" min="1" value={draft.table_number||""} onChange={e=>setDraft({...draft,table_number:e.target.value})}/></label><label>Posti<input type="number" min="1" value={draft.seats||4} onChange={e=>setDraft({...draft,seats:e.target.value})}/></label><button className="primary full" disabled={!draft.table_number} onClick={saveTable}>Salva tavolo</button></div>:modal==="product"?<div className="stack"><label>Nome prodotto<input value={draft.name||""} onChange={e=>setDraft({...draft,name:e.target.value})}/></label><label>Descrizione<input value={draft.description||""} onChange={e=>setDraft({...draft,description:e.target.value})}/></label><label>Categoria<select value={draft.category_id||""} onChange={e=>setDraft({...draft,category_id:e.target.value})}><option value="">Senza categoria</option>{sortedCategories.map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select></label><label>Prezzo (€)<input type="number" min="0" step="0.01" value={draft.price||""} onChange={e=>setDraft({...draft,price:e.target.value})}/></label><button className="primary full" disabled={!draft.name?.trim()||draft.price===""||!Number.isFinite(Number(draft.price))||Number(draft.price)<0} onClick={modal==="product-edit"?saveMenuItem:addMenuItem}>{modal==="product-edit"?"Salva modifiche":"Salva prodotto"}</button></div>:<div className="stack"><label>Nome categoria<input value={draft.name||""} onChange={e=>setDraft({...draft,name:e.target.value})} placeholder="Es. Antipasti"/></label><button className="primary full" disabled={!draft.name?.trim()} onClick={modal==="category-edit"?saveCategoryEdit:saveCategory}>{modal==="category-edit"?"Salva modifiche":"Crea categoria"}</button></div>}</div></div>}
  </div>;
}

function SetupMissing(){return <div className="center-screen"><div className="auth-card"><h1>Configura ImpastoDesk</h1><p>Inserisci URL, chiave publishable e ID ristorante nel file <code>.env</code>. Consulta il README incluso nel pacchetto.</p></div></div>}


createRoot(document.getElementById("root")).render(<App/>);