import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Plus, Key, UserCheck, UserX, Shield, Users, Crown } from "lucide-react";

const ROLE_BADGES: Record<string, { label: string; variant: "default" | "secondary" | "outline" }> = {
  owner: { label: "Owner", variant: "default" },
  manager: { label: "Manager", variant: "secondary" },
  employee: { label: "Employee", variant: "outline" },
};

export default function AccountManagementPage() {
  const [createOpen, setCreateOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState<string | null>(null);
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newDisplayName, setNewDisplayName] = useState("");
  const [newRole, setNewRole] = useState<"owner" | "manager" | "employee">("employee");
  const [newRestaurant, setNewRestaurant] = useState<string>("");
  const [resetPassword, setResetPassword] = useState("");

  const utils = trpc.useUtils();
  const { data: accounts, isLoading } = trpc.auth.listAccounts.useQuery();

  const createMutation = trpc.auth.createAccount.useMutation({
    onSuccess: () => {
      toast.success("Account created");
      utils.auth.listAccounts.invalidate();
      setCreateOpen(false);
      setNewUsername("");
      setNewPassword("");
      setNewDisplayName("");
      setNewRole("employee");
      setNewRestaurant("");
    },
    onError: (err) => toast.error(err.message),
  });

  const resetMutation = trpc.auth.updatePassword.useMutation({
    onSuccess: () => {
      toast.success("Password updated");
      setResetOpen(null);
      setResetPassword("");
    },
    onError: (err) => toast.error(err.message),
  });

  const toggleMutation = trpc.auth.toggleAccount.useMutation({
    onSuccess: () => {
      toast.success("Account updated");
      utils.auth.listAccounts.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const getRoleIcon = (role: string) => {
    if (role === "owner") return <Crown className="w-4 h-4" />;
    if (role === "manager") return <Shield className="w-4 h-4" />;
    return <Users className="w-4 h-4" />;
  };

  return (
    <div className="p-4 md:p-6 max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">User Accounts</h1>
          <p className="text-sm text-muted-foreground mt-1">Manage login credentials and roles for your team</p>
        </div>
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button><Plus className="w-4 h-4 mr-2" /> New Account</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Account</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-2">
              <div className="space-y-2">
                <Label>Display Name</Label>
                <Input value={newDisplayName} onChange={(e) => setNewDisplayName(e.target.value)} placeholder="e.g. Sarah Johnson" />
              </div>
              <div className="space-y-2">
                <Label>Username</Label>
                <Input value={newUsername} onChange={(e) => setNewUsername(e.target.value)} placeholder="e.g. sarah" autoCapitalize="none" />
              </div>
              <div className="space-y-2">
                <Label>Password</Label>
                <Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Min 4 characters" />
              </div>
              <div className="space-y-2">
                <Label>Role</Label>
                <Select value={newRole} onValueChange={(v) => setNewRole(v as any)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="owner">Owner — Full access</SelectItem>
                    <SelectItem value="manager">Manager — Restaurant management</SelectItem>
                    <SelectItem value="employee">Employee — Limited access</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {(newRole === "manager" || newRole === "employee") && (
                <div className="space-y-2">
                  <Label>Assigned Restaurant</Label>
                  <Select value={newRestaurant} onValueChange={setNewRestaurant}>
                    <SelectTrigger><SelectValue placeholder="Select restaurant" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="sangrias">Sangrias</SelectItem>
                      <SelectItem value="tipsy-taco">Tipsy Taco</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
              <Button
                className="w-full"
                onClick={() => createMutation.mutate({
                  username: newUsername,
                  password: newPassword,
                  displayName: newDisplayName,
                  role: newRole,
                  restaurantSlug: newRole !== "owner" ? (newRestaurant || null) : null,
                })}
                disabled={createMutation.isPending || !newUsername || !newPassword || !newDisplayName}
              >
                Create Account
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">Loading accounts...</div>
      ) : !accounts?.length ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            No accounts yet. Create one to get started.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {accounts.map((acct) => (
            <Card key={acct.id} className={!acct.isActive ? "opacity-50" : ""}>
              <CardContent className="flex items-center gap-4 py-4">
                <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                  {getRoleIcon(acct.role)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold">{acct.displayName}</span>
                    <Badge variant={ROLE_BADGES[acct.role]?.variant ?? "outline"}>
                      {ROLE_BADGES[acct.role]?.label ?? acct.role}
                    </Badge>
                    {!acct.isActive && <Badge variant="destructive">Disabled</Badge>}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    @{acct.username}
                    {acct.restaurantSlug && <span className="ml-2">· {acct.restaurantSlug}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <Dialog open={resetOpen === acct.username} onOpenChange={(open) => { setResetOpen(open ? acct.username : null); setResetPassword(""); }}>
                    <DialogTrigger asChild>
                      <Button variant="ghost" size="icon" title="Reset password">
                        <Key className="w-4 h-4" />
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Reset Password for @{acct.username}</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-4 pt-2">
                        <div className="space-y-2">
                          <Label>New Password</Label>
                          <Input type="password" value={resetPassword} onChange={(e) => setResetPassword(e.target.value)} placeholder="Min 4 characters" />
                        </div>
                        <Button
                          className="w-full"
                          onClick={() => resetMutation.mutate({ username: acct.username, newPassword: resetPassword })}
                          disabled={resetMutation.isPending || resetPassword.length < 4}
                        >
                          Update Password
                        </Button>
                      </div>
                    </DialogContent>
                  </Dialog>
                  <Button
                    variant="ghost"
                    size="icon"
                    title={acct.isActive ? "Disable account" : "Enable account"}
                    onClick={() => toggleMutation.mutate({ username: acct.username, isActive: !acct.isActive })}
                  >
                    {acct.isActive ? <UserX className="w-4 h-4 text-destructive" /> : <UserCheck className="w-4 h-4 text-green-600" />}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
