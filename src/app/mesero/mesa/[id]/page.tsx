import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { TableView } from "./TableView";

export default function MeseroMesaPage() {
  return (
    <Suspense fallback={<Loading />}>
      <TableView />
    </Suspense>
  );
}
