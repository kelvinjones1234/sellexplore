import type { Metadata } from "next";
import { getSetupProgressAction } from "@/src/actions/get-started.actions";
import GetStartedView from "./components/get-started-page";

export const metadata: Metadata = {
  title: "Get Started",
};

const GetStarted = async () => {
  const res = await getSetupProgressAction();

  return (
    <GetStartedView
      initialData={res.success ? (res.data ?? null) : null}
      initialError={
        res.success
          ? null
          : (res.error ?? "Unable to load your store setup checklist.")
      }
    />
  );
};

export default GetStarted;
