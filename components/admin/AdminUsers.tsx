export default function AdminUsers() {
  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <h1 className="admin-h1">Użytkownicy</h1>
      </div>
      <div className="admin-info-box">
        Konta są w panelu Supabase, w sekcji Authentication → Users. Ten panel celowo nie ma do nich dostępu:
        wymagałby klucza, który otwiera dane wszystkich użytkowników.
      </div>
    </div>
  );
}
