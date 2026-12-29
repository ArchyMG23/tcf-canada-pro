import { useState } from 'react';
import { Headphones, BookOpen, Mic, PenLine, Calculator, Table2 } from 'lucide-react';
import { IRCC_NCLC_TABLE, lookupNclcLevel } from '../../config/constants';
import { useLanguage } from '../../context/LanguageContext';

const LEVEL_BADGE_COLORS: Record<string, string> = {
  '10': 'bg-[#2563EB] text-white',
  '9': 'bg-[#0EA5E9] text-white',
  '8': 'bg-[#10B981] text-white',
  '7': 'bg-[#22C55E] text-white',
  '6': 'bg-[#EAB308] text-[#0B162C]',
  '5': 'bg-[#F97316] text-white',
  '4': 'bg-[#EF4444] text-white',
};

export function NclcCalculatorSection() {
  const { t } = useLanguage();
  const [coScore, setCoScore] = useState('');
  const [ceScore, setCeScore] = useState('');
  const [eoScore, setEoScore] = useState('');
  const [eeScore, setEeScore] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [results, setResults] = useState<{
    CO: { level: string; note: string } | null;
    CE: { level: string; note: string } | null;
    EO: { level: string; note: string } | null;
    EE: { level: string; note: string } | null;
  } | null>(null);

  function handleCalculate() {
    setValidationError(null);
    const parse = (val: string, min: number, max: number, label: string) => {
      if (val.trim() === '') return { value: null, error: null };
      const n = Number(val);
      if (!Number.isFinite(n) || n < min || n > max) {
        return {
          value: null,
          error: t(
            `${label} : veuillez saisir un score entre ${min} et ${max}.`,
            `${label}: please enter a score between ${min} and ${max}.`
          ),
        };
      }
      return { value: Math.round(n), error: null };
    };

    const co = parse(coScore, 0, 699, t('Compréhension orale', 'Listening (CO)'));
    const ce = parse(ceScore, 0, 699, t('Compréhension écrite', 'Reading (CE)'));
    const eo = parse(eoScore, 0, 20, t('Expression orale', 'Speaking (EO)'));
    const ee = parse(eeScore, 0, 20, t('Expression écrite', 'Writing (EE)'));

    const firstError = co.error || ce.error || eo.error || ee.error;
    if (firstError) {
      setValidationError(firstError);
      setResults(null);
      return;
    }

    if (co.value === null && ce.value === null && eo.value === null && ee.value === null) {
      setValidationError(
        t(
          'Veuillez saisir au moins un score pour calculer votre niveau NCLC.',
          'Please enter at least one score to calculate your NCLC level.'
        )
      );
      setResults(null);
      return;
    }

    setResults({
      CO: co.value !== null ? lookupNclcLevel(co.value, 'CO') : null,
      CE: ce.value !== null ? lookupNclcLevel(ce.value, 'CE') : null,
      EO: eo.value !== null ? lookupNclcLevel(eo.value, 'EO') : null,
      EE: ee.value !== null ? lookupNclcLevel(ee.value, 'EE') : null,
    });
  }

  return (
    <section id="nclc-calculator" className="bg-[#F8FAFD] py-16 lg:py-20 border-t border-[#E2E7F0]">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1D56EB]">
            <Calculator className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('Outil gratuit', 'Free tool')}</span>
          </div>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0B162C]">
            {t('Calculer votre niveau NCLC', 'Calculate your NCLC level')}
          </h2>
          <p className="mt-2 text-sm text-[#475569]">
            {t(
              'Entrez vos scores TCF Canada pour consulter instantanément la correspondance NCLC publiée.',
              'Enter your TCF Canada scores to check the published NCLC equivalency.'
            )}
          </p>
        </div>

        {/* Side-by-side white cards */}
        <div className="mt-9 grid grid-cols-1 gap-6 md:grid-cols-2 items-stretch">
          {/* Left card: 2x2 inputs + button */}
          <div className="rounded-2xl border border-[#E2E7F0] bg-white p-6 flex flex-col justify-between shadow-xs">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <CalcInput
                id="calc-co"
                label={t('Compréhension Orale', 'Listening (CO)')}
                placeholder="331–699"
                max={699}
                value={coScore}
                onChange={setCoScore}
                icon={Headphones}
              />
              <CalcInput
                id="calc-ce"
                label={t('Compréhension Écrite', 'Reading (CE)')}
                placeholder="342–699"
                max={699}
                value={ceScore}
                onChange={setCeScore}
                icon={BookOpen}
              />
              <CalcInput
                id="calc-eo"
                label={t('Expression Orale', 'Speaking (EO)')}
                placeholder="4–20"
                max={20}
                value={eoScore}
                onChange={setEoScore}
                icon={Mic}
              />
              <CalcInput
                id="calc-ee"
                label={t('Expression Écrite', 'Writing (EE)')}
                placeholder="4–20"
                max={20}
                value={eeScore}
                onChange={setEeScore}
                icon={PenLine}
              />
            </div>

            {validationError ? (
              <p
                role="alert"
                className="mt-4 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]"
              >
                {validationError}
              </p>
            ) : null}

            <button
              type="button"
              onClick={handleCalculate}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1D56EB] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1746C4] transition-colors cursor-pointer"
            >
              <Calculator className="w-4 h-4" aria-hidden="true" />
              <span>{t('Calculer mon niveau', 'Calculate my level')}</span>
            </button>
          </div>

          {/* Right card: result display */}
          <div className="rounded-2xl border border-[#E2E7F0] bg-white p-6 flex flex-col justify-center shadow-xs">
            {!results ? (
              <div className="flex flex-col items-center justify-center text-center py-6 text-[#64748B]">
                <Table2 className="w-7 h-7 mb-2 text-[#94A3B8]" aria-hidden="true" />
                <p className="text-sm font-medium text-[#475569]">
                  {t(
                    'Entrez vos scores pour voir vos niveaux NCLC',
                    'Enter your scores to see your NCLC levels'
                  )}
                </p>
                <p className="mt-1 text-xs text-[#64748B] max-w-xs">
                  {t(
                    'Référence indicative uniquement. Les résultats officiels relèvent de France Éducation International.',
                    'Indicative reference only. Official results are issued exclusively by France Éducation International.'
                  )}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="text-xs font-semibold text-[#0B162C]">
                  {t('Résultats indicatifs NCLC', 'Indicative NCLC Results')}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {(
                    [
                      ['CO', t('Compréhension orale', 'Listening (CO)'), results.CO],
                      ['CE', t('Compréhension écrite', 'Reading (CE)'), results.CE],
                      ['EO', t('Expression orale', 'Speaking (EO)'), results.EO],
                      ['EE', t('Expression écrite', 'Writing (EE)'), results.EE],
                    ] as const
                  ).map(([code, label, res]) => (
                    <div
                      key={code}
                      className="rounded-xl border border-[#EEF2F7] bg-[#F8FAFD] p-3.5"
                    >
                      <div className="text-[11px] text-[#64748B]">{label}</div>
                      <div className="mt-1 font-display text-lg font-bold text-[#1D56EB]">
                        {res ? res.level : '—'}
                      </div>
                      <div className="font-mono text-[10px] text-[#64748B]">
                        {res ? res.note : t('Non saisi', 'Not entered')}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Blue-header Official IRCC Equivalency Table */}
        <div className="mt-8 overflow-hidden rounded-2xl border border-[#E2E7F0] bg-white shadow-xs">
          <div className="bg-[#1D56EB] px-6 py-4 text-center text-white">
            <h3 className="font-display text-base font-bold">
              {t('Tableau d’Équivalence NCLC Officiel', 'Official NCLC Equivalency Table')}
            </h3>
            <p className="mt-0.5 text-xs text-blue-100">
              {t(
                'Référence publiée (IRCC · canada.ca) pour convertir vos scores TCF Canada en niveaux NCLC',
                'Published reference (IRCC · canada.ca) to convert TCF Canada scores into NCLC levels'
              )}
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E7F0] bg-[#F8FAFD] text-xs font-semibold text-[#334155]">
                <tr>
                  <th className="px-5 py-3">NCLC</th>
                  <th className="px-5 py-3">{t('Comp. Écrite', 'Reading')}</th>
                  <th className="px-5 py-3">{t('Exp. Écrite', 'Writing')}</th>
                  <th className="px-5 py-3">{t('Comp. Orale', 'Listening')}</th>
                  <th className="px-5 py-3">{t('Exp. Orale', 'Speaking')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F7]">
                {IRCC_NCLC_TABLE.map((row) => (
                  <tr key={row.nclc} className="hover:bg-[#F8FAFD] transition-colors">
                    <td className="px-5 py-3">
                      <span
                        className={`inline-flex h-7 w-7 items-center justify-center rounded-md font-mono text-xs font-bold ${
                          LEVEL_BADGE_COLORS[row.nclc] ?? 'bg-[#1D56EB] text-white'
                        }`}
                      >
                        {row.nclc}
                      </span>
                    </td>
                    <td className="px-5 py-3 font-mono tabular-nums text-xs sm:text-sm text-[#334155] whitespace-nowrap">
                      {row.ceMin}–{row.ceMax}
                    </td>
                    <td className="px-5 py-3 font-mono tabular-nums text-xs sm:text-sm text-[#334155] whitespace-nowrap">
                      {row.eeMin === row.eeMax ? row.eeMin : `${row.eeMin}–${row.eeMax}`}
                    </td>
                    <td className="px-5 py-3 font-mono tabular-nums text-xs sm:text-sm text-[#334155] whitespace-nowrap">
                      {row.coMin}–{row.coMax}
                    </td>
                    <td className="px-5 py-3 font-mono tabular-nums text-xs sm:text-sm text-[#334155] whitespace-nowrap">
                      {row.eoMin === row.eoMax ? row.eoMin : `${row.eoMin}–${row.eoMax}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}

interface CalcInputProps {
  id: string;
  label: string;
  placeholder: string;
  max: number;
  value: string;
  onChange: (next: string) => void;
  icon: typeof Headphones;
}

function CalcInput({ id, label, placeholder, max, value, onChange, icon: Icon }: CalcInputProps) {
  return (
    <div>
      <label
        htmlFor={id}
        className="flex items-center gap-1.5 text-xs font-medium text-[#334155] mb-1.5"
      >
        <Icon className="w-3.5 h-3.5 text-[#1D56EB]" aria-hidden="true" />
        <span>{label}</span>
      </label>
      <input
        id={id}
        type="number"
        min={0}
        max={max}
        inputMode="numeric"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg border border-[#CBD3E1] bg-white px-3 py-2 font-mono tabular-nums text-sm text-[#0B162C] placeholder:text-[#94A3B8] focus:border-[#1D56EB] focus:outline-none"
      />
    </div>
  );
}
