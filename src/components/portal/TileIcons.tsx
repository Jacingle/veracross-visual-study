import athletic from "@/assets/tile-icons/athletic.png";
import attendance from "@/assets/tile-icons/attendance.png";
import calendar from "@/assets/tile-icons/calendar.png";
import email from "@/assets/tile-icons/email.png";
import facultyDir from "@/assets/tile-icons/faculty-dir.png";
import messages from "@/assets/tile-icons/messages.png";
import profile from "@/assets/tile-icons/profile.png";
import studentDir from "@/assets/tile-icons/student-dir.png";

/** The solid blue icons on the home-page tiles (cut from Veracross). Each image is 54px wide; it is shown at 24px. */
const make = (src: string, w: number, h: number) => function TileImage({ className = "" }: { className?: string }) {
  return <img src={src} alt="" width={Math.round((w * 24) / 54)} height={Math.round((h * 24) / 54)} className={`shrink-0 ${className}`} style={{ width: (w * 24) / 54, height: (h * 24) / 54 }} />;
};
export const MessagesTile = make(messages, 54, 42);
export const AttendanceTile = make(attendance, 54, 54);
export const ProfileTile = make(profile, 54, 46);
export const EmailTile = make(email, 54, 54);
export const CalendarTile = make(calendar, 54, 54);
export const AthleticTile = make(athletic, 54, 54);
export const StudentDirTile = make(studentDir, 52, 54);
export const FacultyDirTile = make(facultyDir, 52, 54);
