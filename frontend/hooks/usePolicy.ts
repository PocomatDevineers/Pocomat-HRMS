"use client";

import { useContext } from "react";
import { PolicyContext, type PolicyContextValue } from "@/components/providers/PolicyProvider";

export function usePolicy(): PolicyContextValue {
  return useContext(PolicyContext);
}
