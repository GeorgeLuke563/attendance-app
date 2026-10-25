export function ClassSelect({ classes, value, name = "class" }: { classes: string[]; value: string; name?: string }) {
  return (
    <select name={name} defaultValue={value} className="input w-auto">
      <option value="">All classes</option>
      {classes.map((c) => (
        <option key={c} value={c}>
          {c}
        </option>
      ))}
    </select>
  );
}
