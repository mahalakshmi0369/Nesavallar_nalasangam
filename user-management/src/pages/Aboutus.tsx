import { useState } from 'react'
import { useLanguage } from '../i18n/LanguageContext'
import './Aboutus.css'

export default function Aboutus() {
	const { t } = useLanguage()
	const videos = [
		{
			id: 'hBOJ2U3stSQ',
			title: t('karaikudiVideoOneTitle'),
			credit: t('karaikudiVideoOneCredit'),
		},
		{
			id: 'czqqvznZfVk',
			title: t('karaikudiVideoTwoTitle'),
			credit: t('karaikudiVideoTwoCredit'),
		},
		{
			id: 'PCuOjxz_u1Y',
			title: t('karaikudiVideoThreeTitle'),
			credit: t('karaikudiVideoThreeCredit'),
		},
		{
			id: 'J6ae9lMKrSU',
			title: t('karaikudiVideoFourTitle'),
			credit: t('karaikudiVideoFourCredit'),
		},
		{
			id: '8GuevV7GffA',
			title: t('karaikudiVideoFiveTitle'),
			credit: t('karaikudiVideoFiveCredit'),
		},
	]
	const [selectedVideoIndex, setSelectedVideoIndex] = useState(0)
	const selectedVideo = videos[selectedVideoIndex]

	return (
		<main className="about-page">
			<section className="about-intro" aria-labelledby="about-title">
				<p className="about-eyebrow">{t('aboutEyebrow')}</p>
				<h1 id="about-title">{t('weaversTitle')}</h1>
				<p>{t('aboutWelcome')}</p>
				<p>{t('aboutGoal')}</p>
			</section>

			<section className="about-video-section" aria-labelledby="weavers-video-title">
				<div className="about-video-copy">
					<p className="about-eyebrow">{t('weaversVideoLabel')}</p>
					<h2 id="weavers-video-title">{t('weaversVideoTitle')}</h2>
					<p>{t('weaversVideoDescription')}</p>
				</div>
				<div className="about-video-player">
					<div className="about-video">
						<div className="about-video-frame">
							<iframe
								key={selectedVideo.id}
								title={selectedVideo.title}
								src={`https://www.youtube.com/embed/${selectedVideo.id}?feature=oembed&autoplay=1&mute=1&playsinline=1`}
								referrerPolicy="strict-origin-when-cross-origin"
								allow="autoplay; accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
								allowFullScreen
							/>
						</div>
						<p className="about-video-credit">
							{selectedVideo.credit}{' '}
							<a href={`https://www.youtube.com/watch?v=${selectedVideo.id}`} target="_blank" rel="noreferrer">
								{t('watchVideo')}
							</a>
						</p>
					</div>
					<div className="about-video-choices" role="group" aria-label={t('chooseWeavingVideo')}>
						{videos.map((video, index) => (
							<button
								key={video.id}
								className={index === selectedVideoIndex ? 'about-video-choice active' : 'about-video-choice'}
								type="button"
								aria-pressed={index === selectedVideoIndex}
								onClick={() => setSelectedVideoIndex(index)}
							>
								{video.title}
							</button>
						))}
					</div>
				</div>
			</section>
		</main>
	);
}
