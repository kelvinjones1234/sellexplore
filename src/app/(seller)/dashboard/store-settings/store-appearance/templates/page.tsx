
import { getActiveTemplatesAction } from "@/src/actions/templates.actions";
import TemplateGallery from "./components/TemplateGallery";

export default async function TemplatesPage() {
  // Fetch data on the server
  const response = await getActiveTemplatesAction();
  const templates = response.success ? response.data : [];

  // Pass the data to the interactive client component
  return (
    <main>
      <TemplateGallery initialTemplates={templates} />
    </main>
  );
}
