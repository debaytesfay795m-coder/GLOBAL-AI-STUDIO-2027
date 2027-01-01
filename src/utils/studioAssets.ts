import type { ServiceKey } from "../types";

export const STUDIO_ASSETS = {
  logoMark: "/src/assets/images/studio_logo_mark_1798653100823.jpg",
  heroBackdrop: "/src/assets/images/studio_hero_backdrop_1798653103146.jpg",
  cinemaVideo: "/src/assets/images/tool_cinema_video_1798653101254.jpg",
  imageStudio: "/src/assets/images/tool_image_studio_1798653102371.jpg",
  voiceStudio: "/src/assets/images/tool_voice_studio_1798653102140.jpg",
  movieTimeline: "/src/assets/images/tool_movie_timeline_1798653103108.jpg",
  highlandsFrame: "/src/assets/images/ethiopia_highlands_scene_1798616008926.jpg",
} as const;

export interface StudioToolMeta {
  key: ServiceKey;
  title: string;
  shortLabel: string;
  subtitle: string;
  image: string;
  category: string;
  availabilityLabel: string;
  isLiveInWebApp: boolean;
}

export const STUDIO_TOOLS: StudioToolMeta[] = [
  {
    key: "script_writer",
    title: "AI Script Writer",
    shortLabel: "Script Writer",
    subtitle: "Write structured, scene-by-scene narration and visual direction in English, Tigrinya, or Amharic.",
    image: STUDIO_ASSETS.heroBackdrop,
    category: "Writing",
    availabilityLabel: "Live Gemini · gemini-helium",
    isLiveInWebApp: true,
  },
  {
    key: "image_gen",
    title: "AI Image Generator",
    shortLabel: "Image Generator",
    subtitle: "Generate sharp 16:9, 9:16, or 1:1 concept frames via Hugging Face FLUX or Gemini Image API.",
    image: STUDIO_ASSETS.imageStudio,
    category: "Visuals",
    availabilityLabel: "HF_API_TOKEN or Gemini Key",
    isLiveInWebApp: false,
  },
  {
    key: "text_to_video",
    title: "Text-to-Video",
    shortLabel: "Text-to-Video",
    subtitle: "Direct widescreen cinema clips or vertical reels from natural language prompts with watermark overlay.",
    image: STUDIO_ASSETS.cinemaVideo,
    category: "Video",
    availabilityLabel: "Paid API on Railway",
    isLiveInWebApp: false,
  },
  {
    key: "image_to_video",
    title: "Image-to-Video",
    shortLabel: "Image-to-Video",
    subtitle: "Upload a reference photo (JPG, PNG, or WebP) and animate camera motion with prompt guidance.",
    image: STUDIO_ASSETS.highlandsFrame,
    category: "Video",
    availabilityLabel: "Paid API on Railway",
    isLiveInWebApp: false,
  },
  {
    key: "voice_gen",
    title: "Voice Generator",
    shortLabel: "Voice Generator",
    subtitle: "Synthesize clear male and female narration tracks via edge-tts for English and Amharic scripts.",
    image: STUDIO_ASSETS.voiceStudio,
    category: "Audio",
    availabilityLabel: "Runs on Railway Bot",
    isLiveInWebApp: false,
  },
  {
    key: "movie_maker",
    title: "AI Movie Maker",
    shortLabel: "Movie Maker",
    subtitle: "Combine script scenes, voiceover tracks, and watermarked video frames into one multi-scene pipeline.",
    image: STUDIO_ASSETS.movieTimeline,
    category: "Assembly",
    availabilityLabel: "Paid API on Railway",
    isLiveInWebApp: false,
  },
];
