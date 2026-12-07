// Portal icons cut from the Veracross screenshots as masks, so they take the text color (white in the bar, blue when active).
import assign from "@/assets/student-icons/assign.png";
import calendar from "@/assets/student-icons/calendar.png";
import classes from "@/assets/student-icons/classes.png";
import clock from "@/assets/student-icons/clock.png";
import directory from "@/assets/student-icons/directory.png";
import home from "@/assets/student-icons/home.png";
import lines from "@/assets/student-icons/lines.png";
import mail from "@/assets/student-icons/mail.png";
import megaphone from "@/assets/student-icons/megaphone.png";
import overview from "@/assets/student-icons/overview.png";
import resources from "@/assets/student-icons/resources.png";
import stopwatch from "@/assets/student-icons/stopwatch.png";
import tmail from "@/assets/student-icons/tmail.png";
import tclock from "@/assets/student-icons/tclock.png";
import tbook from "@/assets/student-icons/tbook.png";
import tlist from "@/assets/student-icons/tlist.png";
import tcheck from "@/assets/student-icons/tcheck.png";
import tcal from "@/assets/student-icons/tcal.png";
import tball from "@/assets/student-icons/tball.png";
import tdir from "@/assets/student-icons/tdir.png";
import tcloud from "@/assets/student-icons/tcloud.png";

type P = { className?: string; strokeWidth?: number };
/** w and h are the screenshot's pixels (taken at 2x), shown at half that size. */
export const mask = (src: string, w: number, h: number) => ({ className = "" }: P) => (
  <span aria-hidden className={`inline-block shrink-0 bg-current ${className}`} style={{ width: w / 2, height: h / 2, WebkitMaskImage: `url(${src})`, maskImage: `url(${src})`, WebkitMaskSize: "100% 100%", maskSize: "100% 100%", WebkitMaskRepeat: "no-repeat", maskRepeat: "no-repeat" }} />
);
export const NavClasses = mask(classes, 32, 32);
export const NavClock = mask(clock, 33, 34);
export const NavAssignments = mask(assign, 28, 34);
export const NavCalendar = mask(calendar, 35, 34);
export const NavResources = mask(resources, 30, 34);
export const NavDirectory = mask(directory, 35, 31);
export const TopHome = mask(home, 30, 30);
export const TopMail = mask(mail, 44, 33);
export const TabOverview = mask(overview, 34, 43);
export const TabStopwatch = mask(stopwatch, 36, 41);
export const TabMegaphone = mask(megaphone, 42, 39);
export const TabLines = mask(lines, 40, 27);

// The right-hand column of the student home page (sizes are the screenshot's 2x pixels).
export const HomeMail = mask(tmail, 72, 55);
export const HomeClock = mask(tclock, 48, 48);
export const HomeBook = mask(tbook, 40, 48);
export const HomeList = mask(tlist, 46, 46);
export const HomeCheck = mask(tcheck, 48, 48);
export const HomeCal = mask(tcal, 48, 48);
export const HomeBall = mask(tball, 48, 48);
export const HomeDir = mask(tdir, 46, 48);
export const HomeCloud = mask(tcloud, 29, 20);
