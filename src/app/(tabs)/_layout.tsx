import AppTabs from "@/components/navigation/AppTabs";
import RequireAuth from "@/components/guards/RequireAuth";
import SyncBridge from "@/offline/SyncBridge";
import NotificationsBridge from "@/notifications/NotificationsBridge";
import { AccountGateProvider } from "@/providers/AccountGateProvider";
import { HouseholdProvider } from "@/providers/HouseholdProvider";
import { TabBarProvider } from "@/providers/TabBarProvider";

export default function TabsLayout() {
  return (
    <RequireAuth>
      <HouseholdProvider>
        <TabBarProvider>
          <AccountGateProvider>
            <AppTabs />
            <SyncBridge />
            <NotificationsBridge />
          </AccountGateProvider>
        </TabBarProvider>
      </HouseholdProvider>
    </RequireAuth>
  );
}
