\set ON_ERROR_STOP on
set role authenticated;
set request.uid='00000000-0000-0000-0000-00000000000a';
insert into workspaces(id,name) values('10000000-0000-0000-0000-000000000000','A') returning name;
insert into stores(id,workspace_id,name) values('20000000-0000-0000-0000-000000000000','10000000-0000-0000-0000-000000000000','S');
insert into order_lines(workspace_id,store_id,external_order_id,customer_ref,order_date,product,quantity,unit_price) values('10000000-0000-0000-0000-000000000000','20000000-0000-0000-0000-000000000000','1','c','2026-01-01','p',1,1);
set request.uid='00000000-0000-0000-0000-00000000000b';
do $$ declare n int; begin
 if (select count(*) from workspaces)+(select count(*) from stores)+(select count(*) from order_lines)<>0 then raise 'LEAK: read'; end if;
 delete from order_lines; get diagnostics n=row_count; if n<>0 then raise 'LEAK: delete'; end if;
 begin insert into stores(workspace_id,name) values('10000000-0000-0000-0000-000000000000','x'); raise 'LEAK: insert';
 exception when insufficient_privilege then null; end;
 begin insert into workspace_members values('10000000-0000-0000-0000-000000000000',auth.uid()); raise 'LEAK: join';
 exception when insufficient_privilege then null; end;
end $$;
select 'RLS checks passed';
