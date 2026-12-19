export type InlineNode =
  | { kind: "text"; value: string }
  | { kind: "bold"; value: string }
  | { kind: "code"; value: string }
  | { kind: "link"; label: string; href: string };

export type DocBlock =
  | { kind: "heading"; text: string }
  | { kind: "paragraph"; inlines: InlineNode[] }
  | { kind: "list"; ordered?: boolean; items: InlineNode[][] }
  | { kind: "codeblock"; lang: string; code: string }
  | { kind: "table"; headers: string[]; rows: InlineNode[][][] };

export type DocContent = {
  title: string;
  blocks: DocBlock[];
};
