// Directory icons cut from the Veracross screenshots as masks, so they take the text color (blue when active).
import households from "@/assets/dir-icons/households.png";
import faculty from "@/assets/dir-icons/faculty.png";
import map from "@/assets/dir-icons/map.png";
import students from "@/assets/dir-icons/students.png";

type P = { className?: string };
const mask = (src: string, w: number, h: number) => ({ className = "" }: P) => (
  <span aria-hidden className={`inline-block shrink-0 bg-current ${className}`} style={{ width: w, height: h, WebkitMaskImage: `url(${src})`, maskImage: `url(${src})`, WebkitMaskSize: "100% 100%", maskSize: "100% 100%", WebkitMaskRepeat: "no-repeat", maskRepeat: "no-repeat" }} />
);
export const StudentsIcon = mask(students, 18, 21.5);
export const HouseholdsIcon = mask(households, 20, 19.5);
export const FacultyIcon = mask(faculty, 20, 20.5);
export const MapIcon = mask(map, 17, 16.5);
