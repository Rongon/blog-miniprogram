export interface Post {
  slug: string;
  title: string;
  summary: string;
  category: string;
  tags: string[];
  date: string;
  readingMinutes: number;
  cover: string;
  body: string;
}

export interface ProjectSection {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
}

export interface ProjectLink {
  label: string;
  url: string;
}

export interface Project {
  slug: string;
  name: string;
  tagline: string;
  summary: string;
  role: string;
  period: string;
  stack: string[];
  thumb: string;
  highlights: string[];
  links: ProjectLink[];
  sections: ProjectSection[];
}

export interface GalleryPhoto {
  src: string;
  alt: string;
}
