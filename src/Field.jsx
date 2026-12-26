export default function Field({ label, name, ...input }) {
  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <input id={name} name={name} required {...input} />
    </div>
  )
}
