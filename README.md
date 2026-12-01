# ImpastoDesk

Gestionale web per ristorante: cassa, camerieri, cucina, menu e sincronizzazione realtime.

## Backend già creato
- Supabase project: `paimsxfqekqmyzdoqasi`
- URL: `https://paimsxfqekqmyzdoqasi.supabase.co`
- Regione: `eu-central-1`
- Restaurant ID: `b97fd325-ac91-4226-ba30-217b89073855`
- Schema iniziale già applicato: profili, categorie, menu, tavoli, ordini, righe ordine, pagamenti, vista totali.
- 30 tavoli e 7 categorie iniziali sono già presenti.

## Avvio in locale
1. Installa Node.js LTS.
2. Estrai lo ZIP e apri un terminale nella cartella `ImpastoDesk`.
3. Crea `.env` copiando `.env.example`.
4. Incolla la chiave **publishable** del progetto Supabase in `VITE_SUPABASE_ANON_KEY` (mai usare service_role o secret key nel browser).
5. Esegui:
   ```bash
   npm install
   npm run dev
   ```
6. Apri l'indirizzo locale mostrato da Vite.

## Primo accesso / amministratore
- Dalla pagina di accesso scegli “Prima configurazione? Crea il primo account”.
- Il primo profilo creato nel database diventa amministratore.
- Se Supabase richiede conferma email, conferma l'indirizzo e poi accedi: l'app propone il completamento del profilo.
- Configura l'autenticazione email in Supabase Authentication.

## Creazione account staff
Per questa prima versione gli account dello staff si creano da Supabase Dashboard > Authentication > Users. Dopo aver creato l'utente, recupera il suo UUID e inserisci il profilo da SQL Editor:

```sql
insert into public.profiles (id, restaurant_id, display_name, role)
values (
  'UUID_UTENTE',
  'b97fd325-ac91-4226-ba30-217b89073855',
  'Nome staff',
  'waiter' -- oppure cashier, kitchen
);
```

Ruoli disponibili: `admin`, `cashier`, `waiter`, `kitchen`.

## Pubblicazione online
Questa cartella è un progetto Vite pronto per essere pubblicato su un hosting statico come Vercel o Netlify:
- Build command: `npm run build`
- Output directory: `dist`
- Environment variables: le tre variabili `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_RESTAURANT_ID` presenti in `.env.example`.

## Note funzionali
- I tavoli mostrano lo stato libero/occupato/pronto.
- Il cameriere seleziona un tavolo, aggiunge prodotti e invia la comanda.
- La cucina vede le comande non completate e aggiorna lo stato dei singoli piatti.
- Cassa e amministratore vedono il conto, i pagamenti e possono chiuderlo.
- Categorie e prodotti sono modificabili; i prodotti rimossi vengono disattivati per conservare lo storico.
- Le modifiche a ordini, righe ordine e menu sono sincronizzate con Supabase Realtime.

## Limiti da completare prima dell'uso operativo
Questa è una prima versione funzionante del gestionale, non ancora un POS certificato. Prima dell'uso reale vanno completati e testati: stampa comande/scontrini, gestione account staff dall'interfaccia, annullamenti e storno pagamenti, split conto, gestione turni e test su più dispositivi/rete.

## Registrazione dello staff e conferma email

- Il primo profilo creato per il ristorante viene assegnato automaticamente al ruolo `admin`.
- Gli account successivi possono completare la registrazione come `waiter` (cameriere), `kitchen` (cucina) oppure `cashier` (cassa). Non possono autoassegnarsi il ruolo amministratore.
- La creazione del profilo passa dalla funzione PostgreSQL `public.create_my_profile`, che controlla il ruolo lato database.
- Per far tornare il link di conferma all'app, in Supabase apri **Authentication → URL Configuration** e imposta **Site URL** su `https://impastodesk.vercel.app`; aggiungi lo stesso indirizzo tra i **Redirect URLs** consentiti. L'app invia il redirect all'origine dalla quale è stata aperta.
- Dopo aver confermato l'email, torna su `https://impastodesk.vercel.app`, accedi con la stessa email e password e completa il profilo scegliendo il ruolo dello staff.
