
import { getActiveTemplates } from "@/src/actions/templates.actions";
import TemplateGalleryClient from "./components/Main";

export default async function TemplatesPage() {
  // Fetch data on the server
  const response = await getActiveTemplates();
  const templates = response.success ? response.data : [];

  // Pass the data to the interactive client component
  return (
    <main>
      <TemplateGalleryClient initialTemplates={templates} />
    </main>
  );
}
