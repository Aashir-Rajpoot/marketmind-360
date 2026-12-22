revoke all on workspaces,workspace_members,stores,order_lines from anon,authenticated;
grant select,insert,update,delete on workspaces,stores,order_lines to authenticated;
grant select on workspace_members to authenticated;
