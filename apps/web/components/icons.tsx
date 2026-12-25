const PATHS = {
  mic: "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5 11a7 7 0 0 0 14 0M12 18v3M8.5 21h7",
  stop: "M7 7h10v10H7z",
  speaker: "M4 9.5v5h3.5L12 18.5v-13L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11",
  phone: "M6.600 3.500 9.500 4l1.200 4-2 1.600a12 12 0 0 0 5.700 5.700l1.600-2 4 1.200.5 2.900a2.500 2.500 0 0 1-2.600 3C10.500 20 4 13.500 3.600 6.100a2.500 2.500 0 0 1 3-2.600Z",
  check: "m5 12.500 4.500 4.500L19 7.500",
  half: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM12 4v16M12 8h6.500M12 12h8M12 16h6.500",
  cross: "m7 7 10 10M17 7 7 17",
  alert: "M12 4 2.500 20h19zM12 10v4.500M12 17.300v.2",
  clock: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM12 8v4.500l3 2",
  edit: "M4 20h4L19 9l-4-4L4 16zM13 7l4 4",
  trash: "M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13M10 11v5M14 11v5",
  plus: "M12 5v14M5 12h14",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={PATHS[name]} />
    </svg>
  );
}
