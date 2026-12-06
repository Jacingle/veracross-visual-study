// The class website tab icons are the exact glyphs from the Veracross site, cut out as masks so they take the text color
// (blue when the tab is active, black otherwise). Each is drawn at its natural size (the artwork is 3x).
import homePng from "@/assets/site-icons/home.png";
import postsPng from "@/assets/site-icons/posts.png";
import timelinePng from "@/assets/site-icons/timeline.png";
import calendarPng from "@/assets/site-icons/calendar.png";
import resourcesPng from "@/assets/site-icons/resources.png";
import photosPng from "@/assets/site-icons/photos.png";
import discussionsPng from "@/assets/site-icons/discussions.png";
import directoryPng from "@/assets/site-icons/directory.png";

type P = { className?: string };
const mask = (src: string, w: number, h: number) => ({ className = "" }: P) => (
  <span aria-hidden className={`inline-block shrink-0 bg-current ${className}`} style={{ width: w, height: h, WebkitMaskImage: `url(${src})`, maskImage: `url(${src})`, WebkitMaskSize: "100% 100%", maskSize: "100% 100%", WebkitMaskRepeat: "no-repeat", maskRepeat: "no-repeat" }} />
);

export const HomeIcon = mask(homePng, 25.3, 21.0);
export const PostsIcon = mask(postsPng, 28.0, 24.3);
export const TimelineIcon = mask(timelinePng, 24.0, 24.3);
export const CalendarIcon = mask(calendarPng, 26.0, 28.0);
export const FolderIcon = mask(resourcesPng, 29.3, 22.3);
export const PhotosIcon = mask(photosPng, 29.7, 24.3);
export const DiscussionsIcon = mask(discussionsPng, 27.7, 22.3);
export const DirectoryIcon = mask(directoryPng, 20.3, 24.3);
