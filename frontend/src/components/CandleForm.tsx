import { useState } from 'react'
import { EMOTIONS, type Emotion } from '../types/candle'
import { EMOTION_HEX } from '../engine/tokens'
import { MAX_STORY_GRAPHEMES, graphemeCount, validateStory } from '../i18n/text'
import { t } from '../i18n'

export interface NewCandle {
  content: string
  emotion: Emotion
  preserve: boolean
}

interface Props {
  onSubmit: (c: NewCandle) => void
  onCancel: () => void
}

/** Show the character counter only when the limit is getting close. */
const COUNTER_FROM = 240

export function CandleForm({ onSubmit, onCancel }: Props) {
  const [text, setText] = useState('')
  const [emotion, setEmotion] = useState<Emotion>('hope')
  const [preserve, setPreserve] = useState(false)
  const [error, setError] = useState('')
  const count = graphemeCount(text)

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const result = validateStory(text)
    if (!result.ok) {
      setError(result.reason === 'empty' ? t('err.empty') : t('err.tooLong'))
      return
    }
    onSubmit({ content: result.text, emotion, preserve })
  }

  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="form-title">
      <form
        className="sheet__body form"
        onSubmit={submit}
        onKeyDown={(e) => e.key === 'Escape' && onCancel()}
      >
        <h2 id="form-title">{t('form.title')}</h2>

        <label className="form__label" htmlFor="story">
          {t('form.placeholder')}
        </label>
        <textarea
          id="story"
          className="form__text"
          value={text}
          rows={5}
          autoFocus
          aria-invalid={error ? true : undefined}
          aria-describedby="story-help"
          onChange={(e) => {
            setText(e.target.value)
            setError('')
          }}
        />
        <p id="story-help" className="form__help" role="status">
          {error ? (
            <span className="form__error">{error}</span>
          ) : count >= COUNTER_FROM ? (
            <span className={count > MAX_STORY_GRAPHEMES ? 'form__error' : undefined}>
              {t('form.counter', { count })}
            </span>
          ) : null}
        </p>

        <fieldset className="form__emotions">
          <legend>{t('form.emotion')}</legend>
          {EMOTIONS.map((em) => (
            <label key={em} className="chip">
              <input
                type="radio"
                name="emotion"
                value={em}
                checked={emotion === em}
                onChange={() => setEmotion(em)}
              />
              <span className="chip__dot" style={{ background: EMOTION_HEX[em] }} aria-hidden="true" />
              {t(`emotion.${em}`)}
            </label>
          ))}
        </fieldset>

        <label className="form__check">
          <input type="checkbox" checked={preserve} onChange={(e) => setPreserve(e.target.checked)} />
          <span>
            {t('form.preserve')}
            <small>{t('form.preserveHelp')}</small>
          </span>
        </label>

        <p className="form__note">{t('form.note')}</p>
        <p className="form__note">{t('form.crisis')}</p>

        <div className="form__actions">
          <button type="submit" className="primary-button">
            {t('form.submit')}
          </button>
          <button type="button" className="text-button" onClick={onCancel}>
            {t('form.cancel')}
          </button>
        </div>
      </form>
    </div>
  )
}
