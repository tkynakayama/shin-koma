begin;
alter table public.sk_pieces drop constraint sk_pieces_skill_check,
 add constraint sk_pieces_skill_check check (skill between 0 and 34);
commit;
