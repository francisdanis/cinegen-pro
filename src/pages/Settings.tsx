import { motion } from "framer-motion";
import { 
  Bell, 
  Key, 
  User,
  Zap,
  LogOut
} from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { useAuth } from "@/hooks/useAuth";

interface SettingsProps {
  onSignOut?: () => void;
}

export const Settings = ({ onSignOut }: SettingsProps) => {
  const { user, signOut } = useAuth();

  const handleSignOut = async () => {
    await signOut();
    onSignOut?.();
  };

  return (
    <div className="p-8 space-y-8 max-w-4xl">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <h1 className="text-3xl font-bold text-foreground">Settings</h1>
        <p className="text-muted-foreground mt-1">Manage your account and preferences</p>
      </motion.div>

      {/* Profile Section */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
      >
        <GlassCard>
          <div className="flex items-center gap-3 mb-6">
            <User className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-semibold text-foreground">Profile</h2>
          </div>

          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <Label htmlFor="name">Full Name</Label>
              <Input
                id="name"
                defaultValue="John Doe"
                className="mt-1.5 bg-muted border-border"
              />
            </div>
            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                defaultValue="john@example.com"
                className="mt-1.5 bg-muted border-border"
              />
            </div>
          </div>

          <div className="flex justify-end mt-6">
            <Button className="btn-primary-glow">Save Changes</Button>
          </div>
        </GlassCard>
      </motion.div>

      {/* API Keys Section */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
      >
        <GlassCard>
          <div className="flex items-center gap-3 mb-6">
            <Key className="w-5 h-5 text-amber-400" />
            <h2 className="text-lg font-semibold text-foreground">API Configuration</h2>
          </div>

          <div className="space-y-4">
            <div>
              <Label>ElevenLabs API Key</Label>
              <div className="flex gap-2 mt-1.5">
                <Input
                  type="password"
                  placeholder="sk_..."
                  className="bg-muted border-border font-mono"
                />
                <Button variant="outline" className="border-border">
                  Verify
                </Button>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Used for voice cloning and text-to-speech
              </p>
            </div>

            <Separator className="bg-border" />

            <div>
              <Label>Replicate API Key</Label>
              <div className="flex gap-2 mt-1.5">
                <Input
                  type="password"
                  placeholder="r8_..."
                  className="bg-muted border-border font-mono"
                />
                <Button variant="outline" className="border-border">
                  Verify
                </Button>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Used for face swapping and enhancement
              </p>
            </div>

            <Separator className="bg-border" />

            <div>
              <Label>Sync Labs API Key</Label>
              <div className="flex gap-2 mt-1.5">
                <Input
                  type="password"
                  placeholder="sk-..."
                  className="bg-muted border-border font-mono"
                />
                <Button variant="outline" className="border-border">
                  Verify
                </Button>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Used for lip synchronization
              </p>
            </div>
          </div>
        </GlassCard>
      </motion.div>

      {/* Notifications Section */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
      >
        <GlassCard>
          <div className="flex items-center gap-3 mb-6">
            <Bell className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-semibold text-foreground">Notifications</h2>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-foreground">Email Notifications</p>
                <p className="text-sm text-muted-foreground">
                  Receive email when a video is ready
                </p>
              </div>
              <Switch defaultChecked />
            </div>

            <Separator className="bg-border" />

            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-foreground">Processing Alerts</p>
                <p className="text-sm text-muted-foreground">
                  Get notified when processing fails
                </p>
              </div>
              <Switch defaultChecked />
            </div>

            <Separator className="bg-border" />

            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-foreground">Weekly Reports</p>
                <p className="text-sm text-muted-foreground">
                  Summary of your usage and generations
                </p>
              </div>
              <Switch />
            </div>
          </div>
        </GlassCard>
      </motion.div>

      {/* Usage Section */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
      >
        <GlassCard>
          <div className="flex items-center gap-3 mb-6">
            <Zap className="w-5 h-5 text-amber-400" />
            <h2 className="text-lg font-semibold text-foreground">Usage & Limits</h2>
          </div>

          <div className="grid gap-6 sm:grid-cols-3">
            <div className="text-center p-4 rounded-lg bg-muted/50">
              <p className="text-3xl font-bold text-foreground">24</p>
              <p className="text-sm text-muted-foreground">Videos Generated</p>
            </div>
            <div className="text-center p-4 rounded-lg bg-muted/50">
              <p className="text-3xl font-bold text-foreground">2.4h</p>
              <p className="text-sm text-muted-foreground">Total Runtime</p>
            </div>
            <div className="text-center p-4 rounded-lg bg-muted/50">
              <p className="text-3xl font-bold text-foreground">∞</p>
              <p className="text-sm text-muted-foreground">Remaining</p>
            </div>
          </div>
        </GlassCard>
      </motion.div>

      {/* Sign Out Section */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
      >
        <GlassCard>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-foreground">Sign Out</h2>
              <p className="text-sm text-muted-foreground mt-1">
                {user?.email}
              </p>
            </div>
            <Button 
              variant="destructive" 
              onClick={handleSignOut}
              className="flex items-center gap-2"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </Button>
          </div>
        </GlassCard>
      </motion.div>
    </div>
  );
};
