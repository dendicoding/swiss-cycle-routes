import { useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { LogIn, LogOut, UserPlus, Clock3 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { PathHistoryItem, UserProfile } from '@/lib/supabase';

interface Props {
  session: Session | null;
  profile: UserProfile | null;
  history: PathHistoryItem[];
  loading: boolean;
  onLogin: (email: string, password: string) => Promise<void>;
  onSignup: (email: string, username: string, password: string) => Promise<void>;
  onSignOut: () => Promise<void>;
  onSelectHistory: (item: PathHistoryItem) => void;
}

export default function AuthPanel({
  session,
  profile,
  history,
  loading,
  onLogin,
  onSignup,
  onSignOut,
  onSelectHistory,
}: Props) {
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupUsername, setSignupUsername] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [error, setError] = useState<string | null>(null);

  const submitLogin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    try {
      await onLogin(loginEmail.trim(), loginPassword);
      setLoginPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossibile accedere');
    }
  };

  const submitSignup = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    try {
      await onSignup(signupEmail.trim(), signupUsername.trim(), signupPassword);
      setSignupPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossibile registrarsi');
    }
  };

  return (
    <Card className="w-[360px] shadow-xl border-border/70 bg-card/95 backdrop-blur-sm">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Account Supabase</CardTitle>
        <CardDescription className="text-xs">
          {session ? 'Sei connesso. La cronologia viene salvata nel database.' : 'Accedi o crea un account per salvare i percorsi per utente.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!session ? (
          <Tabs value={mode} onValueChange={(value) => setMode(value as 'login' | 'signup')} className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="login">Login</TabsTrigger>
              <TabsTrigger value="signup">Signup</TabsTrigger>
            </TabsList>

            <TabsContent value="login" className="space-y-3">
              <form onSubmit={submitLogin} className="space-y-3">
                <Input
                  type="email"
                  placeholder="Email"
                  value={loginEmail}
                  onChange={(event) => setLoginEmail(event.target.value)}
                  autoComplete="email"
                />
                <Input
                  type="password"
                  placeholder="Password"
                  value={loginPassword}
                  onChange={(event) => setLoginPassword(event.target.value)}
                  autoComplete="current-password"
                />
                <Button type="submit" className="w-full" disabled={loading}>
                  <LogIn className="mr-2 h-4 w-4" />
                  Login
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="signup" className="space-y-3">
              <form onSubmit={submitSignup} className="space-y-3">
                <Input
                  type="text"
                  placeholder="Username"
                  value={signupUsername}
                  onChange={(event) => setSignupUsername(event.target.value)}
                  autoComplete="username"
                />
                <Input
                  type="email"
                  placeholder="Email"
                  value={signupEmail}
                  onChange={(event) => setSignupEmail(event.target.value)}
                  autoComplete="email"
                />
                <Input
                  type="password"
                  placeholder="Password"
                  value={signupPassword}
                  onChange={(event) => setSignupPassword(event.target.value)}
                  autoComplete="new-password"
                />
                <Button type="submit" className="w-full" disabled={loading}>
                  <UserPlus className="mr-2 h-4 w-4" />
                  Crea account
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        ) : (
          <div className="space-y-4">
            <div className="rounded-lg border border-border bg-secondary/40 p-3">
              <p className="text-xs text-muted-foreground">Profilo attivo</p>
              <p className="text-sm font-semibold">{profile?.username ?? session.user.email}</p>
              <p className="text-xs text-muted-foreground break-all">{session.user.email}</p>
            </div>

            <Button variant="outline" className="w-full" onClick={onSignOut} disabled={loading}>
              <LogOut className="mr-2 h-4 w-4" />
              Logout
            </Button>

            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <Clock3 className="h-3.5 w-3.5" />
                Cronologia percorsi
              </div>
              {history.length === 0 ? (
                <p className="text-xs text-muted-foreground">Nessun percorso salvato ancora.</p>
              ) : (
                <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                  {history.map((item) => (
                    <button
                      key={item.uuid}
                      type="button"
                      onClick={() => onSelectHistory(item)}
                      className="w-full rounded-lg border border-border bg-background/70 p-3 text-left transition-colors hover:bg-secondary/70"
                    >
                      <div className="text-xs font-medium">
                        <span className="text-swiss-green">{item.startPoint.label}</span>
                        <span className="mx-1 text-muted-foreground">→</span>
                        <span>{item.endPoint.label}</span>
                      </div>
                      <p className="mt-1 text-[10px] text-muted-foreground">
                        {new Date(item.created_at).toLocaleString('it-CH', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {error && <p className="text-xs text-red-600">{error}</p>}
      </CardContent>
    </Card>
  );
}