export type Source = {
  id: string; name: string; kind: string; layer: string; url?: string | null; query?: string | null;
  region: string; config: any; enabled: boolean;
};

export type Candidate = {
  name: string;
  start_date?: string | null;
  end_date?: string | null;
  city?: string | null; state?: string | null; country?: string | null; venue?: string | null;
  official_url?: string | null; ticket_url?: string | null; image_url?: string | null;
  description?: string;
  kindHint?: string;
  trusted?: boolean;       // fonte já é da área vascular (sociedade / site oficial)
  structured?: boolean;    // data veio de campo estruturado
  sourceName: string;
  sourceId: string;
  raw?: any;
};

export type Signal = {
  key: string; kind: "noticia" | "dominio" | "web"; title: string; url?: string | null;
  publisher?: string | null; published_at?: string | null; detected_name?: string | null; detected_date?: string | null;
};

export type Log = (level: "info" | "success" | "warn" | "error", stage: string, message: string, meta?: any) => void;

export type AdapterResult = { candidates: Candidate[]; signals: Signal[]; note?: string };
export type Adapter = (src: Source, log: Log) => Promise<AdapterResult>;
