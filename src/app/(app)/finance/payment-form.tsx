import { db } from "@/lib/db";
import { PAYMENT_METHODS } from "@/lib/constants";
import { fullName } from "@/lib/format";
import { SubmitButton } from "@/components/submit-button";
import { addPayment } from "./actions";

export async function PaymentForm({ studentId, back = "/finance" }: { studentId?: string; back?: string }) {
  const classes = await db.classGroup.findMany({
    orderBy: [{ grade: "asc" }, { name: "asc" }],
    include: { students: { where: { status: "ACTIVE" }, orderBy: [{ lastName: "asc" }] } },
  });
  return (
    <form action={addPayment} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <input type="hidden" name="back" value={back} />
      <div className="lg:col-span-2">
        <label className="label" htmlFor="p-s">O&apos;quvchi</label>
        <select id="p-s" name="studentId" defaultValue={studentId} className="input" required>
          {classes.map((c) => (
            <optgroup key={c.id} label={c.name}>
              {c.students.map((s) => <option key={s.id} value={s.id}>{fullName(s)}</option>)}
            </optgroup>
          ))}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="p-a">Summa (so&apos;m)</label>
        <input id="p-a" name="amount" type="number" min={1000} step={1000} required className="input" placeholder="2 500 000" />
      </div>
      <div>
        <label className="label" htmlFor="p-m">Usul</label>
        <select id="p-m" name="method" className="input">
          {Object.entries(PAYMENT_METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="p-n">Izoh</label>
        <input id="p-n" name="note" className="input" placeholder="Chek raqami…" />
      </div>
      <div className="sm:col-span-2 lg:col-span-5">
        <SubmitButton>To&apos;lovni qabul qilish</SubmitButton>
        <span className="ml-3 text-xs text-slate-500">Ota-onaga chek avtomatik yuboriladi.</span>
      </div>
    </form>
  );
}
