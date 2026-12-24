import { OfflineView } from "@/components/offline-view";
import { ToastProvider } from "@/components/toast";

export const metadata = { title: "オフライン", robots: { index: false } };

/** 通信できないときに Service Worker が出す画面。だれが開いても同じ中身で、記録は端末から読む */
export default function Page() {
  return (
    <ToastProvider>
      <main>
        <OfflineView />
      </main>
    </ToastProvider>
  );
}
