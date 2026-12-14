import { CONTRIBUTORS } from "@/lib/contributors";

interface ContributorsListProps {
  className?: string;
}

export function ContributorsList({ className = "" }: ContributorsListProps) {
  const people = CONTRIBUTORS.filter((c) => c.name.trim().length > 0);
  if (people.length === 0) return null;

  return (
    <div className={className}>
      <p className="mb-1 font-medium">Contributors</p>
      <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1">
        {people.map((c) => (
          <li key={c.name} className="whitespace-nowrap">
            {c.name}
          </li>
        ))}
      </ul>
    </div>
  );
}