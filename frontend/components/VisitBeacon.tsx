"use client";

import { useEffect } from "react";

import { recordVisit } from "@/lib/identity";

/** Dispara el ping anónimo de visita una vez por carga de página. */
export default function VisitBeacon() {
  useEffect(() => {
    recordVisit();
  }, []);

  return null;
}
