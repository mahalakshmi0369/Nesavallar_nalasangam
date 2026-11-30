import { useLanguage } from '../i18n/LanguageContext'
import './LanguageSelect.css'

export default function LanguageSelect() {
  const { language, setLanguage, t } = useLanguage()

  return (
    <label className="language-selector">
      <span className="language-selector-label">{t('language')}</span>
      <select
        aria-label={t('language')}
        value={language}
        onChange={(event) => setLanguage(event.currentTarget.value === 'ta' ? 'ta' : 'en')}
      >
        <option value="en">English</option>
        <option value="ta">தமிழ்</option>
      </select>
    </label>
  )
}
