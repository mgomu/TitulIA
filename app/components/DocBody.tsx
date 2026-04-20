"use client";

import { useEffect, useMemo } from "react";

import type { Estudio } from "@/app/lib/schema";
import { TOC_SECTIONS, useApp } from "@/app/lib/state";

import { Masthead } from "./sections/Masthead";
import { ResumenEjecutivo } from "./sections/ResumenEjecutivo";
import { Identificacion } from "./sections/Identificacion";
import { Tradicion } from "./sections/Tradicion";
import { Gravamenes } from "./sections/Gravamenes";
import { Limitaciones } from "./sections/Limitaciones";
import { MedidasCautelares } from "./sections/MedidasCautelares";
import { FalsaTradicion } from "./sections/FalsaTradicion";
import { Conclusion } from "./sections/Conclusion";
import { Firma } from "./sections/Firma";

interface Props {
  data: Estudio;
}

export function DocBody({ data }: Props) {
  const { dispatch } = useApp();
  const sectionIds = useMemo(() => TOC_SECTIONS.map((s) => s.id), []);

  useEffect(() => {
    const elements = sectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el != null);
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            dispatch({ type: "SET_ACTIVE_SECTION", id: entry.target.id });
          }
        }
      },
      { rootMargin: "-30% 0px -60% 0px" },
    );
    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [sectionIds, dispatch]);

  return (
    <article className="doc">
      <Masthead data={data} />
      <ResumenEjecutivo data={data} />
      <Identificacion data={data} />
      <Tradicion data={data} />
      <Gravamenes data={data} />
      <Limitaciones data={data} />
      <MedidasCautelares data={data} />
      <FalsaTradicion data={data} />
      <Conclusion data={data} />
      <Firma data={data} />
    </article>
  );
}
