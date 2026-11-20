interface ReadOnlyModuleProps {
  content: React.ReactNode;
}

export function ReadOnlyModule({ content }: ReadOnlyModuleProps) {
  return (
    <div className="type-code-note whitespace-pre-wrap p-1">
      {content}
    </div>
  );
}