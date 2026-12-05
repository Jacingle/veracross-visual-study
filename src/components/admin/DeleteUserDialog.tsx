import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { loginName, type User } from "@/lib/auth-rules";
import { useSchool } from "@/lib/school-store";
import { removeUser, unlinkUser, userLinks } from "@/lib/user-links";

/**
 * Deleting a person. Someone who teaches, assists or is enrolled in a class can't be deleted; the dialog lists their classes and
 * offers to remove them from those first. Once they are in no class it asks to delete, and the delete cleans up their photo and records.
 */
export function DeleteUserDialog({ user, onClose }: { user: User; onClose: () => void }) {
  const school = useSchool();
  const name = `${user.first} ${user.last}`.trim() || loginName(user);
  const links = userLinks(school.sections, user.personId);
  const classes = new Set(links.map((l) => l.sectionId)).size;
  const removeFromClasses = () => {
    school.update((s) => ({ ...s, sections: unlinkUser(s.sections, user.personId) }));
    toast.success(`${name} was removed from ${classes} ${classes === 1 ? "class" : "classes"}`);
  };
  const del = () => {
    const r = removeUser(school, user.id);
    if (!r.ok) { toast.error(r.reason); if (!r.links) onClose(); return; }
    school.update((s) => { const x = removeUser(s, user.id); return x.ok ? x.state : s; });
    toast.success(`${name} was deleted`);
    onClose();
  };
  const blockedReason = removeUser(school, user.id);
  const cannot = !blockedReason.ok && !blockedReason.links ? blockedReason.reason : null;
  const btn = "h-[34px] px-4 text-[14px] font-semibold";
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-[520px] rounded-none text-[14px]">
        <DialogHeader>
          <DialogTitle className="border-b border-dotted border-vc-gray-light pb-2 text-[22px] font-normal">{cannot ? "Can't delete this account" : links.length ? `Can't delete ${name} yet` : `Delete ${name}?`}</DialogTitle>
          <DialogDescription className="sr-only">Deleting a person who is in classes needs them to be removed from those classes first.</DialogDescription>
        </DialogHeader>
        {cannot ? <p>{cannot}</p> : links.length > 0 ? (
          <>
            <p>{name} is in {classes} {classes === 1 ? "class" : "classes"}, and a person who is in a class can't be deleted. You can remove {name} from {classes === 1 ? "it" : "these classes"} first, and then delete.</p>
            <ul aria-label="Classes" className="max-h-52 overflow-y-auto border border-vc-line">{links.map((l) => <li key={`${l.sectionId}${l.as}`} className="flex justify-between gap-3 border-b border-vc-line px-3 py-1.5 last:border-0"><span><b>{l.code}</b> <span className="text-vc-gray">{l.name}</span></span><span className="shrink-0 text-vc-gray-dark">{l.as}</span></li>)}</ul>
            <div className="flex justify-end gap-2"><button type="button" onClick={onClose} className={`${btn} border border-vc-gray-light/80 hover:bg-vc-panel`}>Cancel</button><button type="button" onClick={removeFromClasses} className={`${btn} bg-ax-go text-primary-foreground hover:brightness-95`}>Remove from {classes} {classes === 1 ? "class" : "classes"}</button></div>
          </>
        ) : (
          <>
            <p>{name} isn't in any class. Deleting the account also deletes their photo and the grades, attendance and submissions recorded for them. This can't be undone.</p>
            <div className="flex justify-end gap-2"><button type="button" onClick={onClose} className={`${btn} border border-vc-gray-light/80 hover:bg-vc-panel`}>Cancel</button><button type="button" onClick={del} className={`${btn} bg-destructive text-primary-foreground hover:brightness-95`}>Delete User</button></div>
          </>
        )}
        {cannot && <div className="flex justify-end"><button type="button" onClick={onClose} className={`${btn} border border-vc-gray-light/80 hover:bg-vc-panel`}>OK</button></div>}
      </DialogContent>
    </Dialog>
  );
}
