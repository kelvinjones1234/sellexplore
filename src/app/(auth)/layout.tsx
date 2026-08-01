import PublicNavbar from "../(public)/components/PublicNavbar";

export default function GeneralLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <div className="min-h-screen flex flex-col">
        <header className="px-3 fixed w-full top-5 z-30 /">
          <PublicNavbar />
        </header>
        <main>{children}</main>
      </div>
    </>
  );
}
