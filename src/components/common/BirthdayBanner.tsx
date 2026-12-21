import { useEffect, useState } from 'react';
import { Cake } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { employeeService } from '../../services/employeeService.ts';
import type { Employee } from '../../types/index.ts';

export function isBirthdayToday(dateOfBirth?: string | null): boolean {
  if (!dateOfBirth) return false;
  const parts = dateOfBirth.split('-');
  if (parts.length !== 3) return false;
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  const now = new Date();
  return now.getMonth() + 1 === month && now.getDate() === day;
}

interface Props {
  mode: 'employee' | 'team';
}

export default function BirthdayBanner({ mode }: Props) {
  const { user } = useAuth();
  const [birthdayEmployees, setBirthdayEmployees] = useState<Employee[]>([]);

  useEffect(() => {
    if (mode !== 'team') return;
    employeeService.getAllEmployees()
      .then((list) => setBirthdayEmployees(list.filter((e) => isBirthdayToday(e.dateOfBirth))))
      .catch(() => setBirthdayEmployees([]));
  }, [mode]);

  if (mode === 'employee') {
    if (!isBirthdayToday(user?.dateOfBirth)) return null;
    return (
      <div className="rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 via-orange-50 to-pink-50 p-4 sm:p-5 flex items-center gap-4 shadow-sm">
        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#EF7D35] to-pink-500 text-white flex items-center justify-center shrink-0 shadow">
          <Cake size={24} />
        </div>
        <div>
          <h3 className="text-base sm:text-lg font-extrabold text-[#1F1410]">
            Happy Birthday, {user?.name}!
          </h3>
          <p className="text-xs sm:text-sm text-[#78655A] mt-0.5">
            Wishing you a wonderful birthday and a great year ahead from the entire Orphic Solution team!
          </p>
        </div>
      </div>
    );
  }

  if (birthdayEmployees.length === 0) return null;

  return (
    <div className="rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 via-orange-50 to-pink-50 p-4 sm:p-5 flex items-center gap-4 shadow-sm">
      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#EF7D35] to-pink-500 text-white flex items-center justify-center shrink-0 shadow">
        <Cake size={24} />
      </div>
      <div>
        <h3 className="text-sm sm:text-base font-extrabold text-[#1F1410]">
          Today&apos;s Birthday{birthdayEmployees.length > 1 ? 's' : ''}!
        </h3>
        <p className="text-xs sm:text-sm text-[#78655A] mt-0.5">
          Wish{' '}
          <span className="font-bold text-[#1F1410]">
            {birthdayEmployees.map((e) => `${e.name} (${e.employeeId})`).join(', ')}
          </span>{' '}
          a very Happy Birthday!
        </p>
      </div>
    </div>
  );
}
