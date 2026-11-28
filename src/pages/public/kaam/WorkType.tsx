import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check } from 'lucide-react';
import { FarmerShell, BarButton } from '../../../features/farmer/FarmerShell';
import { PhotoCredit } from '../../../features/farmer/PhotoCredit';
import { OPERATIONS, type Operation, type OperationId } from '../../../features/farmer/demo';

function OperationTile({
  op,
  selected,
  onSelect,
  delay,
}: {
  op: Operation;
  selected: boolean;
  onSelect: () => void;
  delay: number;
}) {
  const [failed, setFailed] = useState(false);
  const { Icon } = op;

  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      style={{ animationDelay: `${delay}ms` }}
      className={`tile-lift animate-fade-up relative overflow-hidden rounded-gov border-2 bg-white text-left ${
        selected ? 'border-green shadow-[0_0_0_3px_rgba(23,107,58,0.15)]' : 'border-line'
      }`}
    >
      <span className="relative block aspect-[4/3] w-full bg-navy2">
        {failed ? (
          <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-navy to-navy2">
            <Icon size={44} className="text-white/45" aria-hidden="true" />
          </span>
        ) : (
          <img
            src={op.image}
            alt=""
            width={720}
            height={540}
            loading="lazy"
            onError={() => setFailed(true)}
            className="h-full w-full object-cover"
          />
        )}
        {selected && (
          <span className="animate-pop absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center bg-green text-white">
            <Check size={15} aria-hidden="true" />
          </span>
        )}
      </span>

      <span className="block px-1.5 py-2 text-center">
        <span className="block text-[15px] font-semibold leading-tight text-navy">{op.hi}</span>
        <span className="mt-0.5 block text-[10.5px] uppercase tracking-wide text-slate">{op.en}</span>
      </span>
    </button>
  );
}

export default function WorkType() {
  const navigate = useNavigate();
  const [selected, setSelected] = useState<OperationId | null>(null);
  const chosen = OPERATIONS.find((o) => o.id === selected);

  return (
    <FarmerShell
      step={1}
      title="काम चुनें"
      backTo="/"
      speak={
        chosen
          ? `${chosen.hi} चुना। आगे बढ़ें दबाएं`
          : 'आप क्या करना चाहते हैं? तस्वीर पर टैप करें'
      }
      bar={
        <BarButton
          label="आगे बढ़ें"
          hint={chosen ? chosen.hi : 'पहले काम चुनें'}
          disabled={!chosen}
          onClick={() => navigate(`/kaam/khet?op=${selected}`)}
        />
      }
    >
      <div className="px-3 pt-4">
        <h1 className="text-[22px] leading-tight text-navy">आप क्या करना चाहते हैं?</h1>
        <p className="mt-1 text-[12.5px] text-slate">तस्वीर पर टैप करें</p>
      </div>

      <div role="radiogroup" aria-label="काम का प्रकार" className="mt-3 grid grid-cols-2 gap-2.5 px-3">
        {OPERATIONS.map((op, i) => (
          <OperationTile
            key={op.id}
            op={op}
            delay={i * 35}
            selected={selected === op.id}
            onSelect={() => setSelected(op.id)}
          />
        ))}
      </div>

      <PhotoCredit />
    </FarmerShell>
  );
}
