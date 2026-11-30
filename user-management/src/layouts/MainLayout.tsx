import { NavLink, Outlet } from "react-router-dom";
import LanguageSelect from "../components/LanguageSelect";
import { useLanguage } from "../i18n/LanguageContext";

const navigation = [
	{ label: "dashboard", to: "/" },
	{ label: "users", to: "/users" },
] as const;

export default function MainLayout() {
	const { t } = useLanguage();

	return (
		<div style={styles.app}>
			<aside style={styles.sidebar}>
				<div style={styles.brand}>{t("brand")}</div>
				<nav aria-label={t("mainNavigation")} style={styles.navigation}>
					{navigation.map(({ label, to }) => (
						<NavLink
							key={to}
							to={to}
							end={to === "/"}
							style={({ isActive }) => ({
								...styles.navLink,
								...(isActive ? styles.activeNavLink : {}),
							})}
						>
							{t(label)}
						</NavLink>
					))}
				</nav>
			</aside>

			<div style={styles.mainColumn}>
				<header style={styles.header}>
					<h1 style={styles.title}>{t("brand")}</h1>
					<LanguageSelect />
				</header>
				<main style={styles.content}>
					<Outlet />
				</main>
			</div>
		</div>
	);
}

const styles: Record<string, React.CSSProperties> = {
	app: {
		display: "flex",
		minHeight: "100vh",
		backgroundColor: "#f8fafc",
		color: "#0f172a",
		fontFamily: "Arial, sans-serif",
	},
	sidebar: {
		width: 240,
		flexShrink: 0,
		padding: 24,
		backgroundColor: "#0f172a",
		color: "#fff",
	},
	brand: { marginBottom: 32, fontSize: 20, fontWeight: 700 },
	navigation: { display: "grid", gap: 8 },
	navLink: {
		padding: "12px 14px",
		borderRadius: 8,
		color: "#cbd5e1",
		textDecoration: "none",
	},
	activeNavLink: { backgroundColor: "#334155", color: "#fff" },
	mainColumn: { display: "flex", flex: 1, flexDirection: "column" },
	header: {
		display: "flex",
		alignItems: "center",
		justifyContent: "space-between",
		padding: "20px 32px",
		backgroundColor: "#fff",
		borderBottom: "1px solid #e2e8f0",
	},
	title: { margin: 0, fontSize: 20 },
	content: { flex: 1, padding: 32 },
};
