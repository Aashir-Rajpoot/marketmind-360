create table workspaces(id uuid primary key default gen_random_uuid(),name text not null,currency text not null default 'PKR',owner_id uuid not null default auth.uid() references auth.users,created_at timestamptz not null default now());
create table workspace_members(workspace_id uuid references workspaces on delete cascade,user_id uuid references auth.users on delete cascade,primary key(workspace_id,user_id));
create table stores(id uuid primary key default gen_random_uuid(),workspace_id uuid not null references workspaces on delete cascade,name text not null,unique(workspace_id,id));
create table order_lines(id uuid primary key default gen_random_uuid(),workspace_id uuid not null,store_id uuid not null,external_order_id text not null,customer_ref text not null,order_date date not null,product text not null,quantity numeric not null check(quantity>0),unit_price numeric not null check(unit_price>=0),unit_cost numeric check(unit_cost>=0),
 foreign key(workspace_id,store_id) references stores(workspace_id,id) on delete cascade,unique(store_id,external_order_id,product));
create index on order_lines(workspace_id,order_date);
create function is_member(w uuid) returns boolean language sql stable security definer set search_path=public as $$select exists(select 1 from workspace_members where workspace_id=w and user_id=auth.uid())$$;
create function add_owner() returns trigger language plpgsql security definer set search_path=public as $$begin insert into workspace_members values(new.id,new.owner_id);return new;end$$;
create trigger workspace_owner after insert on workspaces for each row execute function add_owner();
alter table workspaces enable row level security;
alter table workspace_members enable row level security;
alter table stores enable row level security;
alter table order_lines enable row level security;
create policy read_ws on workspaces for select using(owner_id=auth.uid() or is_member(id));
create policy own_ws on workspaces for all using(owner_id=auth.uid()) with check(owner_id=auth.uid());
create policy read_members on workspace_members for select using(is_member(workspace_id));
create policy member_stores on stores for all using(is_member(workspace_id)) with check(is_member(workspace_id));
create policy member_lines on order_lines for all using(is_member(workspace_id)) with check(is_member(workspace_id));
