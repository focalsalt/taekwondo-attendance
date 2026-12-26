import { Link } from 'react-router'
import SignOutButton from './SignOutButton.jsx'

export default function Home({ isHead }) {
  return (
    <main>
      <h1>教練首頁</h1>
      <nav className="actions">
        <Link className="btn btn-auto" to="/attendance">點名</Link>
        <Link className="btn btn-auto" to="/students">學員名單</Link>
        {isHead && <Link className="btn btn-auto" to="/coaches">教練管理</Link>}
        <Link className="btn btn-auto" to="/account">改密碼</Link>
        <SignOutButton />
      </nav>
    </main>
  )
}
