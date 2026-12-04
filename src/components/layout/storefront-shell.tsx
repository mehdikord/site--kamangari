import { Providers } from "@/components/providers";
import { StorefrontProvider } from "@/components/storefront-context";
import { getShellData } from "@/server/queries/storefront";
import { AgeGate } from "./age-gate";
import { ageScript } from "./age-script";
import { Footer } from "./footer";
import { Header } from "./header";

/** Storefront chrome: header, footer, age gate and the shared client data. */
export async function StorefrontShell({ children }: { children: React.ReactNode }) {
  const data = await getShellData();
  return (
    <>
      {/* decides before first paint whether the age question has been answered */}
      <script dangerouslySetInnerHTML={{ __html: ageScript }} />
      <Providers>
        <StorefrontProvider data={data}>
          <div id="app">
            <a href="#main" className="sr-only z-50 bg-brand p-3 focus:not-sr-only focus:fixed focus:start-2 focus:top-2 focus:text-white">رفتن به محتوای اصلی</a>
            <Header />
            <main id="main" className="min-h-[70svh]">{children}</main>
            <Footer data={data} />
          </div>
          <AgeGate />
        </StorefrontProvider>
      </Providers>
    </>
  );
}
