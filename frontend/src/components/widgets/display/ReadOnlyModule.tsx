interface ReadOnlyModuleProps {
  content: React.ReactNode;
}

export function ReadOnlyModule({ content }: ReadOnlyModuleProps) {
  return (
    <div className="text-sm text-[#94a3b8] whitespace-pre-wrap leading-relaxed p-1">
      {content}
    </div>
  );
}