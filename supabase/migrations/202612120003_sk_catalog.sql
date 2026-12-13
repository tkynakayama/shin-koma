begin;
create table public.sk_catalog (
 category text not null check(category in ('piece','order')),
 id smallint not null check(id>=0),
 rule_version text not null,
 definition jsonb not null check(jsonb_typeof(definition)='object' and definition ? 'name'),
 primary key(category,id,rule_version)
);
alter table public.sk_catalog enable row level security;
revoke all on public.sk_catalog from public, anon, authenticated;
grant select on public.sk_catalog to authenticated,service_role;
create policy sk_catalog_read on public.sk_catalog for select to authenticated using (true);
insert into public.sk_catalog(category,id,rule_version,definition) values
('piece',0,'1.2','{"id":0,"kind":0,"name":"反逆の歩兵","element":"火","cost":1,"desc":"斜め前1マスの敵駒を取る。二歩は不可","rarity":"R","power":3,"color":"#ff7958"}'::jsonb),
('piece',1,'1.2','{"id":1,"kind":0,"name":"突撃歩兵","element":"風","cost":1,"desc":"前方2マスが空なら2マス前へ","rarity":"R","power":3,"color":"#58efca"}'::jsonb),
('piece',2,'1.2','{"id":2,"kind":0,"name":"後退歩兵","element":"水","cost":1,"desc":"真後ろの空きマスへ","rarity":"R","power":3,"color":"#65ceff"}'::jsonb),
('piece',3,'1.2','{"id":3,"kind":1,"name":"疾走の香車","element":"風","cost":2,"desc":"前方の味方1枚を越える。捕獲可","rarity":"SR","power":4,"color":"#58efca"}'::jsonb),
('piece',4,'1.2','{"id":4,"kind":1,"name":"逆風の香車","element":"水","cost":1,"desc":"後方2マス以内の空きマスへ。飛越不可","rarity":"R","power":3,"color":"#65ceff"}'::jsonb),
('piece',5,'1.2','{"id":5,"kind":2,"name":"疾風の天馬","element":"風","cost":2,"desc":"後方に桂馬跳び。捕獲可","rarity":"SR","power":4,"color":"#58efca"}'::jsonb),
('piece',6,'1.2','{"id":6,"kind":2,"name":"雷獣の桂馬","element":"光","cost":2,"desc":"左右2マスと前後1マスの桂馬跳び。捕獲可","rarity":"SR","power":4,"color":"#ffd568"}'::jsonb),
('piece',7,'1.2','{"id":7,"kind":3,"name":"影渡りの銀狼","element":"闇","cost":1,"desc":"真後ろの空きマスへ","rarity":"R","power":3,"color":"#dd91ff"}'::jsonb),
('piece',8,'1.2','{"id":8,"kind":3,"name":"月影の忍者","element":"闇","cost":2,"desc":"真横1マスの敵駒を取る","rarity":"SR","power":4,"color":"#dd91ff"}'::jsonb),
('piece',9,'1.2','{"id":9,"kind":4,"name":"不動明王","element":"火","cost":3,"desc":"空きマスに通常移動。次の相手の手が終わるまで捕獲不可","rarity":"SSR","power":5,"color":"#ff7958"}'::jsonb),
('piece',10,'1.2','{"id":10,"kind":4,"name":"守護騎士","element":"光","cost":3,"desc":"隣接する玉以外の味方と位置交換","rarity":"SSR","power":5,"color":"#ffd568"}'::jsonb),
('piece',11,'1.2','{"id":11,"kind":4,"name":"鋼鉄の金将","element":"地","cost":1,"desc":"斜め後ろ1マスの空きマスへ","rarity":"R","power":3,"color":"#efae65"}'::jsonb),
('piece',12,'1.2','{"id":12,"kind":5,"name":"雷鳴の角神","element":"光","cost":3,"desc":"縦横1マスへ。捕獲可","rarity":"SSR","power":5,"color":"#ffd568"}'::jsonb),
('piece',13,'1.2','{"id":13,"kind":5,"name":"幻影の角","element":"闇","cost":3,"desc":"斜めの味方1枚を越える。捕獲可","rarity":"SSR","power":5,"color":"#dd91ff"}'::jsonb),
('piece',14,'1.2','{"id":14,"kind":5,"name":"鳳凰の角","element":"火","cost":2,"desc":"縦横2マス以内の空きマスへ。飛越不可","rarity":"SR","power":4,"color":"#ff7958"}'::jsonb),
('piece',15,'1.2','{"id":15,"kind":6,"name":"時空龍王","element":"時空","cost":5,"desc":"縦横3マス以内で味方1枚を越える。捕獲可","rarity":"UR","power":8,"color":"#aa9bff"}'::jsonb),
('piece',16,'1.2','{"id":16,"kind":6,"name":"炎帝の飛車","element":"火","cost":3,"desc":"斜め1マスへ。捕獲可","rarity":"SSR","power":5,"color":"#ff7958"}'::jsonb),
('piece',17,'1.2','{"id":17,"kind":6,"name":"転移の飛車","element":"時空","cost":3,"desc":"斜め2マス先の空きマスに瞬間移動","rarity":"SSR","power":5,"color":"#aa9bff"}'::jsonb),
('piece',18,'1.2','{"id":18,"kind":0,"name":"横陣の歩兵","element":"地","cost":1,"desc":"左右1マスの空きへ。二歩不可","rarity":"R","power":3,"color":"#efae65"}'::jsonb),
('piece',19,'1.2','{"id":19,"kind":0,"name":"神速の歩兵","element":"風","cost":3,"desc":"前方3マスが空なら3マス前へ","rarity":"SSR","power":5,"color":"#58efca"}'::jsonb),
('piece',20,'1.2','{"id":20,"kind":1,"name":"横風の香車","element":"風","cost":1,"desc":"左右1マスの空きへ","rarity":"R","power":3,"color":"#58efca"}'::jsonb),
('piece',21,'1.2','{"id":21,"kind":1,"name":"烈風の香車","element":"火","cost":2,"desc":"斜め前2マス以内へ直進。捕獲可","rarity":"SR","power":4,"color":"#ff7958"}'::jsonb),
('piece',22,'1.2','{"id":22,"kind":1,"name":"天地逆転の香車","element":"時空","cost":5,"desc":"真後ろに直進。捕獲可","rarity":"UR","power":8,"color":"#aa9bff"}'::jsonb),
('piece',23,'1.2','{"id":23,"kind":2,"name":"白銀の天馬","element":"光","cost":1,"desc":"左右2マスの空きへ跳躍","rarity":"R","power":3,"color":"#ffd568"}'::jsonb),
('piece',24,'1.2','{"id":24,"kind":2,"name":"流星の桂馬","element":"火","cost":2,"desc":"前に3、左右に1跳ぶ。捕獲可","rarity":"SR","power":4,"color":"#ff7958"}'::jsonb),
('piece',25,'1.2','{"id":25,"kind":2,"name":"月光の桂馬","element":"闇","cost":2,"desc":"斜め2マスの空きへ跳躍","rarity":"SR","power":4,"color":"#dd91ff"}'::jsonb),
('piece',26,'1.2','{"id":26,"kind":3,"name":"疾風の銀将","element":"風","cost":1,"desc":"左右1マスの空きへ","rarity":"R","power":3,"color":"#58efca"}'::jsonb),
('piece',27,'1.2','{"id":27,"kind":3,"name":"白狼の銀将","element":"水","cost":2,"desc":"斜め前2マスへ跳躍。捕獲可","rarity":"SR","power":4,"color":"#65ceff"}'::jsonb),
('piece',28,'1.2','{"id":28,"kind":3,"name":"妖狐の銀将","element":"闇","cost":3,"desc":"斜めに2〜3マス直進。空き限定","rarity":"SSR","power":5,"color":"#dd91ff"}'::jsonb),
('piece',29,'1.2','{"id":29,"kind":4,"name":"黄金の門番","element":"光","cost":1,"desc":"後方2マスが空なら2マス後ろへ","rarity":"R","power":3,"color":"#ffd568"}'::jsonb),
('piece',30,'1.2','{"id":30,"kind":4,"name":"城壁の金将","element":"地","cost":2,"desc":"左右2マスへ直進。空き限定","rarity":"SR","power":4,"color":"#efae65"}'::jsonb),
('piece',31,'1.2','{"id":31,"kind":5,"name":"月輪の角","element":"光","cost":2,"desc":"縦横2マスの空きへ跳躍","rarity":"SR","power":4,"color":"#ffd568"}'::jsonb),
('piece',32,'1.2','{"id":32,"kind":5,"name":"星降りの角神","element":"時空","cost":5,"desc":"縦横3マス以内へ直進。捕獲可","rarity":"UR","power":8,"color":"#aa9bff"}'::jsonb),
('piece',33,'1.2','{"id":33,"kind":6,"name":"紅蓮の飛車","element":"火","cost":2,"desc":"斜め2マス以内へ直進。捕獲可","rarity":"SR","power":4,"color":"#ff7958"}'::jsonb),
('piece',34,'1.2','{"id":34,"kind":6,"name":"竜巻の飛車","element":"風","cost":3,"desc":"斜め3マスの空きへ跳躍","rarity":"SSR","power":5,"color":"#58efca"}'::jsonb),
('order',0,'1.2','{"name":"時の砂","rank":"R","cost":1,"desc":"持ち時間を60秒延長","seconds":60,"id":0}'::jsonb),
('order',1,'1.2','{"name":"時空の祝福","rank":"SSR","cost":5,"desc":"持ち時間を3分延長","seconds":180,"id":1}'::jsonb),
('order',2,'1.2','{"name":"神泉","rank":"R","cost":0,"desc":"神力を3回復（上限10）","id":2}'::jsonb),
('order',3,'1.2','{"name":"背水の祈り","rank":"SR","cost":0,"desc":"自分の神力が0なら5回復","id":3}'::jsonb),
('order',4,'1.2','{"name":"月蝕","rank":"SR","cost":2,"desc":"相手の神力を最大4減らす","id":4}'::jsonb),
('order',5,'1.2','{"name":"鏡の祭壇","rank":"SSR","cost":0,"desc":"相手の方が神力が多い時、同じ値まで回復","id":5}'::jsonb),
('order',6,'1.2','{"name":"静寂の結界","rank":"SR","cost":3,"desc":"次の相手手番、駒の特殊能力を封印","id":6}'::jsonb),
('order',7,'1.2','{"name":"封歩の印","rank":"R","cost":1,"desc":"次の相手手番、歩打ちを禁止","id":7}'::jsonb),
('order',8,'1.2','{"name":"龍虎封じ","rank":"SSR","cost":4,"desc":"次の相手手番、飛・角打ちを禁止","id":8}'::jsonb),
('order',9,'1.2','{"name":"天牢封印","rank":"UR","cost":8,"desc":"次の相手手番、全持ち駒の打ち込みを禁止","id":9}'::jsonb);
commit;
