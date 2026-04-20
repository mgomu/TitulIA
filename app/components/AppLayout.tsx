"use client";

import { useCallback } from "react";

import { useApp } from "@/app/lib/state";
import { uploadAndStream } from "@/app/lib/upload";

import { CenterDoc } from "./CenterDoc";
import { DisclaimerBanner } from "./DisclaimerBanner";
import { Header } from "./Header";
import { LeftPanel } from "./LeftPanel";
import { RightRail } from "./RightRail";

const MAX_BYTES = 4 * 1024 * 1024;

export function AppLayout() {
  const { state, dispatch } = useApp();

  const onFileSelected = useCallback(
    (file: File) => {
      if (file.type && file.type !== "application/pdf") {
        dispatch({ type: "SET_ERROR", code: "not_pdf", detail: null });
        return;
      }
      if (file.size > MAX_BYTES) {
        dispatch({ type: "SET_ERROR", code: "too_large", detail: null });
        return;
      }

      dispatch({
        type: "START_UPLOAD",
        file: { name: file.name, sizeBytes: file.size },
      });
      uploadAndStream(file, dispatch).catch((e: unknown) => {
        dispatch({
          type: "SET_ERROR",
          code: "server_error",
          detail: e instanceof Error ? e.message : null,
        });
      });
    },
    [dispatch],
  );

  return (
    <div data-density={state.density}>
      <DisclaimerBanner />
      <Header />
      <div className="app">
        <LeftPanel onFileSelected={onFileSelected} />
        <CenterDoc />
        <RightRail />
      </div>
    </div>
  );
}
