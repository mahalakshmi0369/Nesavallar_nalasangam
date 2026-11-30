import { useLanguage } from '../i18n/LanguageContext'
import './Dashboard.css'

export default function Dashboard() {
	const { t } = useLanguage()
	const schemes = [
		{
			name: t('nhdpName'),
			benefit: t('nhdpBenefits'),
			image: '/schemes/nhdp.svg',
			imageAlt: t('nhdpImageAlt'),
		},
		{
			name: t('rawMaterialName'),
			benefit: t('rawMaterialBenefits'),
			image: '/schemes/raw-material.svg',
			imageAlt: t('rawMaterialImageAlt'),
		},
		{
			name: t('weaverMudraName'),
			benefit: t('weaverMudraBenefits'),
			image: '/schemes/weaver-mudra.svg',
			imageAlt: t('weaverMudraImageAlt'),
		},
		{
			name: t('marketingAssistanceName'),
			benefit: t('marketingAssistanceBenefits'),
			image: '/schemes/marketing-assistance.svg',
			imageAlt: t('marketingAssistanceImageAlt'),
		},
	]

	return (
		<main className="weaver-dashboard">
			<header className="weaver-dashboard-header">
				<p className="dashboard-eyebrow">{t('weaverSupportEyebrow')}</p>
				<h1>{t('dashboard')}</h1>
				<p>{t('schemesBenefitsIntro')}</p>
			</header>

			<section className="scheme-section" aria-labelledby="scheme-section-title">
				<div className="scheme-section-heading">
					<h2 id="scheme-section-title">{t('schemesBenefitsTitle')}</h2>
					<p>{t('schemesBenefitsSubtitle')}</p>
				</div>

				<ul className="weaver-scheme-grid">
					{schemes.map(({ name, benefit, image, imageAlt }) => (
						<li className="weaver-scheme-card" key={name}>
							<img className="weaver-scheme-image" src={image} alt={imageAlt} />
							<div className="weaver-scheme-content">
								<span className="weaver-scheme-label">{t('weaverScheme')}</span>
								<h3>{name}</h3>
								<h4>{t('keyBenefits')}</h4>
								<p>{benefit}</p>
							</div>
						</li>
					))}
				</ul>

				<p className="scheme-disclaimer">
					{t('schemesDisclaimer')}{' '}
					<a href="https://handlooms.nic.in/" target="_blank" rel="noreferrer">
						{t('officialHandloomPortal')}
					</a>
				</p>
			</section>
		</main>
	)
}
