-- Menu dimostrativo Impasto: 22 prodotti in 7 categorie.
-- Gia' eseguito sul progetto Supabase collegato.
insert into public.menu_items (restaurant_id, category_id, name, description, price, sort_order)
select r.id, c.id, v.name, v.description, v.price, v.sort_order
from public.restaurants r
join (values
 ('Antipasti','Bruschette miste','Tre bruschette: pomodoro, stracciatella e olive',7.50,10),
 ('Antipasti','Tagliere Impasto','Selezione di salumi, formaggi e focaccia',14.00,20),
 ('Antipasti','Fiori di zucca','Fiori di zucca in pastella',8.00,30),
 ('Primi','Carbonara','Rigatoni, guanciale, uova, pecorino e pepe',13.00,10),
 ('Primi','Amatriciana','Mezze maniche, guanciale, pomodoro e pecorino',12.00,20),
 ('Primi','Cacio e pepe','Tonnarelli, pecorino romano e pepe nero',12.00,30),
 ('Primi','Lasagna della casa','Lasagna al ragù, porzione',13.50,40),
 ('Secondi','Saltimbocca alla romana','Vitello, prosciutto crudo e salvia',16.00,10),
 ('Secondi','Polpette al sugo','Polpette di manzo al pomodoro',13.00,20),
 ('Secondi','Pollo alla griglia','Petto di pollo con erbe aromatiche',14.00,30),
 ('Contorni','Patate al forno','Patate arrosto al rosmarino',5.00,10),
 ('Contorni','Verdure grigliate','Verdure di stagione',5.50,20),
 ('Pizze','Margherita','Pomodoro, mozzarella e basilico',8.00,10),
 ('Pizze','Diavola','Pomodoro, mozzarella e salame piccante',10.00,20),
 ('Pizze','Crostino','Mozzarella e prosciutto cotto',9.50,30),
 ('Dolci','Tiramisù','Tiramisù fatto in casa',6.00,10),
 ('Dolci','Panna cotta','Panna cotta con coulis ai frutti rossi',5.50,20),
 ('Bevande','Acqua naturale 0,75 L','',2.50,10),
 ('Bevande','Acqua frizzante 0,75 L','',2.50,20),
 ('Bevande','Coca-Cola 33 cl','',3.00,30),
 ('Bevande','Birra chiara 33 cl','',4.50,40),
 ('Bevande','Calice di vino della casa','Rosso o bianco',5.00,50)
) as v(category_name,name,description,price,sort_order) on true
join public.menu_categories c on c.restaurant_id=r.id and c.name=v.category_name
where r.name='Impasto'
and not exists (select 1 from public.menu_items mi where mi.restaurant_id=r.id and mi.name=v.name);
