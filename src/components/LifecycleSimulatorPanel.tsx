import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Clock,
  Cpu,
  FileCheck2,
  History,
  Landmark,
  Lock,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Wallet,
} from 'lucide-react';
import {
  AuditLogEntry,
  DigitalLegacyFormState,
  DocumentStatus,
  EricAdamAssetAnalysis,
  LegacyLifecycleStage,
  SignedReceipt,
} from '../types/legacy';

interface LifecycleSimulatorPanelProps {
  form: DigitalLegacyFormState;
  docStatus: DocumentStatus;
  signedReceipt: SignedReceipt | null;
  assetAnalysis: EricAdamAssetAnalysis;
  currentStage: LegacyLifecycleStage;
  auditLog: AuditLogEntry[];
  onStageChange: (stage: LegacyLifecycleStage, note?: string) => void;
  onGoToDocument: () => void;
}

interface StageMeta {
  id: LegacyLifecycleStage;
  code: string;
  order: number;
  title: string;
  description: string;
}

export const LIFECYCLE_STAGES: StageMeta[] = [
  {
    id: 'ACTIVE',
    code: 'ACTIVE',
    order: 1,
    title: 'Распоряжение подписано',
    description: 'Документ активен. Владелец пользуется аккаунтом и активами в штатном режиме.',
  },
  {
    id: 'PRESENCE_CHECK',
    code: 'PRESENCE_CHECK',
    order: 2,
    title: '180 дней без входа — проверка присутствия',
    description:
      'Триггер запускает только проверку присутствия через ЭРИК. Смерть не считается установленной, автопродление нод/стейков ещё не отключается.',
  },
  {
    id: 'WAITING_EVIDENCE',
    code: 'WAITING_EVIDENCE',
    order: 3,
    title: 'Сведения о смерти — ожидание документов',
    description:
      'Контакты ответили на запрос ЭРИК. Переводы строго запрещены до официальной проверки документов о смерти агентами АДАМ.',
  },
  {
    id: 'VERIFIED_EVENT',
    code: 'VERIFIED_EVENT',
    order: 4,
    title: 'Документы подтверждены — снимок портфеля АДАМ',
    description:
      'АДАМ фиксирует точку отсечения портфеля по 5 категориям. Автопродление в «Мои узлы» и «Мои стейки» отключается.',
  },
  {
    id: 'INHERITANCE_PROCESS',
    code: 'INHERITANCE_PROCESS',
    order: 5,
    title: 'Исполнение начато — свободные активы переводятся',
    description:
      'Свободные AT/AC переводятся верифицированным наследникам. Ноды работают в «Наследственном режиме / завершении».',
  },
  {
    id: 'PARTIAL_COMPLETION',
    code: 'PARTIAL_COMPLETION',
    order: 6,
    title: 'Поэтапное высвобождение и резерв KYC',
    description:
      'По мере завершения процессов в нодах, стейкинге и проектах средства распределяются; доли без KYC удерживаются в изолированном резерве.',
  },
  {
    id: 'FINAL_RECONCILIATION',
    code: 'FINAL_RECONCILIATION',
    order: 7,
    title: 'Итоговая сверка остатков и резервов',
    description:
      'Проверка завершения всех допущенных процессов, проверка идемпотентности выплат и закрытие резервных контуров.',
  },
  {
    id: 'CLOSED',
    code: 'CLOSED',
    order: 8,
    title: 'Дело закрыто — аудит сохранён',
    description:
      'Аккаунт выведен из активного контура, все обязательства завершены, полный журнал операций зафиксирован.',
  },
];

const SIMULATED_NODES = [
  { id: 'ZION_W04', displayName: 'Моя нода 1', process: 'Блок-валидация #418', releaseDay: 'День 14' },
  { id: 'ZION_W03', displayName: 'Моя нода 2', process: 'Вычислительный пул #209', releaseDay: 'День 21' },
  { id: 'ZION_W05', displayName: 'Моя нода 3', process: 'Хранение и репликация', releaseDay: 'День 30' },
  { id: 'ZION_W07', displayName: 'Моя нода 4', process: 'Цикл консенсуса #112', releaseDay: 'День 45' },
  { id: 'ZION_W06', displayName: 'Моя нода 5', process: 'Пакетный расчёт vNODE', releaseDay: 'День 60' },
  { id: 'ZION_W01', displayName: 'Моя нода 6', process: 'Базовый узел #001', releaseDay: 'День 90' },
];

function parseNumeric(val: string): number {
  if (!val.trim()) return 0;
  const parsed = Number(val.replace(',', '.').trim());
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function formatAmount(val: number): string {
  return val.toLocaleString('ru-RU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export const LifecycleSimulatorPanel: React.FC<LifecycleSimulatorPanelProps> = ({
  form,
  docStatus,
  signedReceipt,
  assetAnalysis,
  currentStage,
  auditLog,
  onStageChange,
  onGoToDocument,
}) => {
  const [kycStatusMap, setKycStatusMap] = useState<Record<string, boolean>>({});

  const activeData = signedReceipt ? signedReceipt.snapshot : form;
  const activeAssets = signedReceipt ? signedReceipt.assetSnapshot : assetAnalysis;

  const currentStageIndex = LIFECYCLE_STAGES.findIndex((s) => s.id === currentStage);
  const currentStageMeta = LIFECYCLE_STAGES[currentStageIndex] ?? LIFECYCLE_STAGES[0];

  const isEventVerifiedOrLater = currentStageIndex >= 3; // VERIFIED_EVENT and onwards
  const isPayoutStarted = currentStageIndex >= 4; // INHERITANCE_PROCESS and onwards
  const isPartialOrLater = currentStageIndex >= 5; // PARTIAL_COMPLETION and onwards
  const isClosed = currentStage === 'CLOSED';

  const filledBeneficiaries = useMemo(
    () =>
      activeData.beneficiaries.filter(
        (b) =>
          b.fullName.trim().length > 0 ||
          parseNumeric(b.atShare) > 0 ||
          parseNumeric(b.acShare) > 0
      ),
    [activeData.beneficiaries]
  );

  const toggleKyc = (benId: string) => {
    setKycStatusMap((prev) => ({
      ...prev,
      [benId]: !(prev[benId] ?? true),
    }));
  };

  // Build deterministic Payout & Reserve Registry rows from entered beneficiaries
  const registryRows = useMemo(() => {
    if (filledBeneficiaries.length === 0) return [];

    const rows: {
      operationId: string;
      heirId: string;
      heirName: string;
      hasKyc: boolean;
      source: string;
      atAmount: number;
      acAmount: number;
      payoutStatus: 'paid' | 'reserved_kyc' | 'pending_release' | 'blocked_before_verify';
    }[] = [];

    const atCap = parseNumeric(activeData.atCustomCap);
    const acCap = parseNumeric(activeData.acCustomCap);
    const totalAtBase = atCap > 0 ? Math.min(atCap, activeAssets.altynToken.total) : activeAssets.altynToken.total;
    const totalAcBase = acCap > 0 ? Math.min(acCap, activeAssets.altynCoin.total) : activeAssets.altynCoin.total;

    const freeRatioAt = activeAssets.altynToken.total > 0 ? activeAssets.altynToken.freeAssets / activeAssets.altynToken.total : 0;
    const freeRatioAc = activeAssets.altynCoin.total > 0 ? activeAssets.altynCoin.freeAssets / activeAssets.altynCoin.total : 0;

    const nodeStakeRatioAt =
      activeAssets.altynToken.total > 0
        ? (activeAssets.altynToken.nodes + activeAssets.altynToken.staking) / activeAssets.altynToken.total
        : 0;
    const nodeStakeRatioAc =
      activeAssets.altynCoin.total > 0
        ? (activeAssets.altynCoin.nodes + activeAssets.altynCoin.staking) / activeAssets.altynCoin.total
        : 0;

    const projectRatioAt =
      activeAssets.altynToken.total > 0 ? activeAssets.altynToken.investProjects / activeAssets.altynToken.total : 0;
    const projectRatioAc =
      activeAssets.altynCoin.total > 0 ? activeAssets.altynCoin.investProjects / activeAssets.altynCoin.total : 0;

    filledBeneficiaries.forEach((ben, idx) => {
      const hasKyc = kycStatusMap[ben.id] ?? (idx === 0);
      const heirName = ben.fullName.trim() || `Наследник #${idx + 1}`;

      const atInput = parseNumeric(ben.atShare);
      const acInput = parseNumeric(ben.acShare);

      const heirAtTotal =
        activeData.distributionMode === 'percent' ? (totalAtBase * atInput) / 100 : atInput;
      const heirAcTotal =
        activeData.distributionMode === 'percent' ? (totalAcBase * acInput) / 100 : acInput;

      // 1. Free balance row
      rows.push({
        operationId: `OP-DL2-FREE-${idx + 1}01`,
        heirId: ben.id,
        heirName,
        hasKyc,
        source: 'Свободные активы',
        atAmount: heirAtTotal * freeRatioAt,
        acAmount: heirAcTotal * freeRatioAc,
        payoutStatus: !isPayoutStarted
          ? 'blocked_before_verify'
          : hasKyc
            ? 'paid'
            : 'reserved_kyc',
      });

      // 2. Nodes + Staking progressive release row
      rows.push({
        operationId: `OP-DL2-NODE-${idx + 1}02`,
        heirId: ben.id,
        heirName,
        hasKyc,
        source: 'Ноды и Стейкинг',
        atAmount: heirAtTotal * nodeStakeRatioAt,
        acAmount: heirAcTotal * nodeStakeRatioAc,
        payoutStatus: !isPayoutStarted
          ? 'blocked_before_verify'
          : !isPartialOrLater
            ? 'pending_release'
            : hasKyc
              ? 'paid'
              : 'reserved_kyc',
      });

      // 3. Invest projects row
      rows.push({
        operationId: `OP-DL2-INV-${idx + 1}03`,
        heirId: ben.id,
        heirName,
        hasKyc,
        source: 'Инвестпроекты (по возврату)',
        atAmount: heirAtTotal * projectRatioAt,
        acAmount: heirAcTotal * projectRatioAc,
        payoutStatus: !isPayoutStarted
          ? 'blocked_before_verify'
          : !isClosed && currentStage !== 'FINAL_RECONCILIATION'
            ? 'pending_release'
            : hasKyc
              ? 'paid'
              : 'reserved_kyc',
      });
    });

    return rows;
  }, [
    filledBeneficiaries,
    activeData,
    activeAssets,
    kycStatusMap,
    isPayoutStarted,
    isPartialOrLater,
    isClosed,
    currentStage,
  ]);

  const handleNextStage = () => {
    if (currentStageIndex < LIFECYCLE_STAGES.length - 1) {
      const next = LIFECYCLE_STAGES[currentStageIndex + 1];
      onStageChange(next.id);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#FEF3C7] border border-[#F3D78D] flex items-center justify-center text-[#B57619] shrink-0">
            <Activity className="w-4 h-4" />
          </div>
          <div>
            <h1 className="text-[18px] sm:text-[20px] font-bold tracking-tight text-[#2A241E]">
              СИМУЛЯТОР ЖИЗНЕННОГО ЦИКЛА И РЕЕСТР ВЫПЛАТ 2.0
            </h1>
            <p className="text-xs text-[#756B5F]">
              Моделирование 8 статусов исполнения распоряжения, режима нод, резервов KYC и журнала аудита
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onGoToDocument}
          className="px-3.5 py-2 rounded-xl bg-white border border-[#E5DFD3] text-[12.5px] font-semibold text-[#3A3229] hover:bg-[#FAF7F0] transition-colors whitespace-nowrap shrink-0"
        >
          Вернуться к документу
        </button>
      </div>

      {/* Document readiness notice */}
      {docStatus === 'draft' && (
        <div className="bg-[#FFFBEB] border border-[#F3DFB8] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#8A530D]">
          <span>
            Документ сейчас находится в статусе <strong>«Черновик — не подписано»</strong>. Для
            полного сценария можно заполнить и подписать форму во вкладке документа или протестировать этапы уже сейчас.
          </span>
          <button
            type="button"
            onClick={onGoToDocument}
            className="font-semibold underline underline-offset-2 whitespace-nowrap"
          >
            Перейти к форме
          </button>
        </div>
      )}

      {/* 8 Official Lifecycle Statuses Stepper */}
      <section className="bg-white border border-[#EAE6DF] rounded-2xl p-5 shadow-[0_1px_4px_rgba(42,36,30,0.04)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#F2EEE6]">
          <div>
            <h2 className="text-[15px] font-bold text-[#2A241E]">
              Статусная модель Digital Legacy 2.0 (8 этапов)
            </h2>
            <p className="text-[12px] text-[#7A7065]">
              Нажмите на любой статус или переходите по шагам для проверки логики блокировок, ЭРИК, АДАМ и нод
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(currentStage === 'PRESENCE_CHECK' || currentStage === 'WAITING_EVIDENCE') && (
              <button
                type="button"
                onClick={() =>
                  onStageChange(
                    'ACTIVE',
                    'Владелец вернулся и авторизовался — проверка присутствия отменена, штатный режим восстановлен.'
                  )
                }
                className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[12px] font-semibold hover:bg-emerald-100 transition-colors whitespace-nowrap"
              >
                Владелец вернулся (сброс в ACTIVE)
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                onStageChange('ACTIVE', 'Симуляция сброшена к исходному статусу ACTIVE.')
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF8F4] border border-[#E5DFD3] text-[12px] font-semibold text-[#5A5045] hover:text-[#2A241E] transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Сброс</span>
            </button>

            <button
              type="button"
              disabled={currentStageIndex >= LIFECYCLE_STAGES.length - 1}
              onClick={handleNextStage}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-b from-[#F59E0B] to-[#D97706] text-white text-[12px] font-semibold shadow-sm hover:brightness-105 disabled:opacity-45 disabled:cursor-not-allowed transition-all whitespace-nowrap"
            >
              <span>Следующий этап</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Interactive 8-Stage Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {LIFECYCLE_STAGES.map((stage, idx) => {
            const isCurrent = stage.id === currentStage;
            const isDone = idx < currentStageIndex;

            return (
              <button
                key={stage.id}
                type="button"
                onClick={() => onStageChange(stage.id)}
                className={`text-left p-3 rounded-xl border transition-all ${
                  isCurrent
                    ? 'bg-[#FEF7EA] border-[#EA8C1E] ring-1 ring-[#EA8C1E]/30'
                    : isDone
                      ? 'bg-[#FAFBF9] border-emerald-200 hover:border-emerald-300'
                      : 'bg-[#FCFBF8] border-[#EAE4D7] hover:border-[#D6CBB8]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span
                    className={`font-mono-tabular text-[10.5px] font-bold ${
                      isCurrent
                        ? 'text-[#B57619]'
                        : isDone
                          ? 'text-emerald-700'
                          : 'text-[#8C7E6E]'
                    }`}
                  >
                    {stage.order}. {stage.code}
                  </span>
                  {isDone && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                  {isCurrent && <Clock className="w-3.5 h-3.5 text-[#D97706] shrink-0" />}
                </div>
                <p className="text-[12px] font-semibold text-[#2A241E] leading-snug">
                  {stage.title}
                </p>
              </button>
            );
          })}
        </div>

        {/* Active Stage Detail Strip */}
        <div className="bg-[#FAF8F4] border border-[#EAE4D7] rounded-xl p-4 flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 max-w-3xl">
            <p className="text-[12px] font-mono-tabular font-bold text-[#9A5B0B]">
              Текущий статус: {currentStageMeta.code} ({currentStageMeta.order} из 8)
            </p>
            <p className="text-[13px] text-[#352E26] leading-relaxed">
              {currentStageMeta.description}
            </p>
          </div>
          <div className="text-right text-[11.5px] text-[#756B5F]">
            <p>
              Выплаты разблокированы:{' '}
              <strong className={isPayoutStarted ? 'text-emerald-700' : 'text-[#9A5B0B]'}>
                {isPayoutStarted ? 'Да (после VERIFIED_EVENT)' : 'Нет (строго запрещены)'}
              </strong>
            </p>
            <p>
              Автопродление нод/стейков:{' '}
              <strong className={isEventVerifiedOrLater ? 'text-[#D97706]' : 'text-[#352E26]'}>
                {isEventVerifiedOrLater ? 'Отключено' : 'Штатный режим'}
              </strong>
            </p>
          </div>
        </div>
      </section>

      {/* Node Continuity Mode Widget */}
      <section className="bg-white border border-[#EAE6DF] rounded-2xl p-5 shadow-[0_1px_4px_rgba(42,36,30,0.04)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#F2EEE6]">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#EDE9FE] text-[#7C3AED] flex items-center justify-center shrink-0">
              <Cpu className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-[15px] font-bold text-[#2A241E]">
                Режим непрерывности нод (Node Continuity Mode)
              </h2>
              <p className="text-[12px] text-[#7A7065]">
                Контроль автопродления в «Мои узлы» и завершение оплаченных циклов без передачи физического ПК/ноутбука
              </p>
            </div>
          </div>

          <span
            className={`text-xs font-semibold px-3 py-1 rounded-lg border ${
              isEventVerifiedOrLater
                ? 'bg-[#FEF7EA] border-[#F2DAB0] text-[#9A5B0B]'
                : 'bg-[#FAF8F4] border-[#E5DFD3] text-[#5C5246]'
            }`}
          >
            {isEventVerifiedOrLater
              ? 'Наследственный режим / завершение'
              : 'Штатный режим работы нод'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {SIMULATED_NODES.map((node) => (
            <div
              key={node.id}
              className="bg-[#FCFBF8] border border-[#EAE4D7] rounded-xl p-3.5 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-bold text-[#2A241E]">
                  {node.displayName}{' '}
                  <span className="font-mono-tabular text-[11px] font-normal text-[#857A6C]">
                    ({node.id})
                  </span>
                </span>
                <span
                  className={`text-[10.5px] font-semibold ${
                    isClosed
                      ? 'text-emerald-700'
                      : isEventVerifiedOrLater
                        ? 'text-[#D97706]'
                        : 'text-[#5C5246]'
                  }`}
                >
                  {isClosed
                    ? 'Завершена'
                    : isEventVerifiedOrLater
                      ? 'Завершение цикла'
                      : 'Активна'}
                </span>
              </div>
              <p className="text-[11.5px] text-[#6B6155]">{node.process}</p>
              <div className="pt-1 border-t border-[#F0ECE3] flex items-center justify-between text-[11px]">
                <span className="text-[#8A7E6E]">Автопродление:</span>
                <span
                  className={`font-semibold ${
                    isEventVerifiedOrLater ? 'text-[#D97706]' : 'text-emerald-700'
                  }`}
                >
                  {isEventVerifiedOrLater ? 'Отключено (подтверждено)' : 'Включено'}
                </span>
              </div>
            </div>
          ))}
        </div>

        <div className="bg-[#FAF8F4] border border-[#EAE4D7] rounded-xl px-4 py-2.5 flex items-start gap-2.5 text-[12px] text-[#5A5045]">
          <ShieldAlert className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
          <span>
            Физическое компьютерное оборудование (ПК, ноутбук, сервер владельца) в состав наследственной передачи не входит; передаются только цифровые активы и начисления после завершения процессов, запущенных до точки отсечения.
          </span>
        </div>
      </section>

      {/* Payout & Reserve Registry Table */}
      <section className="bg-white border border-[#EAE6DF] rounded-2xl p-5 shadow-[0_1px_4px_rgba(42,36,30,0.04)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#F2EEE6]">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#FEF3C7] text-[#D97706] flex items-center justify-center shrink-0">
              <FileCheck2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-[15px] font-bold text-[#2A241E]">
                Реестр выплат и резервов (Payout & Reserve Registry)
              </h2>
              <p className="text-[12px] text-[#7A7065]">
                Каждая выплата защищена от дублирования уникальным ID операции (идемпотентность)
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#6B6155]">
            <Lock className="w-3.5 h-3.5 text-[#D97706]" />
            <span>Переключайте KYC наследника для проверки контура резервирования</span>
          </span>
        </div>

        {filledBeneficiaries.length === 0 ? (
          <div className="bg-[#FAF8F4] border border-[#EAE4D7] rounded-xl p-5 text-center space-y-2">
            <p className="text-sm font-semibold text-[#2A241E]">
              В распоряжении пока не указаны наследники и доли
            </p>
            <p className="text-xs text-[#6B6155] max-w-xl mx-auto">
              Перейдите в документ, заполните карточку хотя бы одного наследника и укажите доли в ALTYN TOKEN (AT) и ALTYN COIN (AC), чтобы увидеть расчёт операций выплат и резервов в этом реестре.
            </p>
            <button
              type="button"
              onClick={onGoToDocument}
              className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-b from-[#F59E0B] to-[#D97706] text-white text-xs font-semibold hover:brightness-105 transition-all"
            >
              <span>Заполнить наследников в документе</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <>
            {/* Interactive KYC toggles per beneficiary */}
            <div className="flex flex-wrap items-center gap-2 bg-[#FAF8F4] border border-[#EAE4D7] rounded-xl p-3">
              <span className="text-xs font-semibold text-[#5C5246] mr-1">
                Статус KYC наследников в симуляторе:
              </span>
              {filledBeneficiaries.map((ben, idx) => {
                const hasKyc = kycStatusMap[ben.id] ?? (idx === 0);
                return (
                  <button
                    key={ben.id}
                    type="button"
                    onClick={() => toggleKyc(ben.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border text-xs font-semibold transition-colors ${
                      hasKyc
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-[#FFFBEB] border-[#F3D78D] text-[#9A5B0B]'
                    }`}
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>{ben.fullName.trim() || `Наследник #${idx + 1}`}:</span>
                    <span>{hasKyc ? 'KYC пройден' : 'Нет KYC (резерв)'}</span>
                  </button>
                );
              })}
            </div>

            <div className="overflow-x-auto border border-[#EAE5DA] rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#FAF7F1] border-b border-[#EAE5DA] text-[#7A6F61]">
                    <th className="py-2.5 px-3 font-semibold">ID операции</th>
                    <th className="py-2.5 px-3 font-semibold">Наследник</th>
                    <th className="py-2.5 px-3 font-semibold">Источник</th>
                    <th className="py-2.5 px-3 font-semibold text-right text-[#6D28D9]">AT</th>
                    <th className="py-2.5 px-3 font-semibold text-right text-[#D97706]">AC</th>
                    <th className="py-2.5 px-3 font-semibold">KYC</th>
                    <th className="py-2.5 px-3 font-semibold">Статус операции</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2EEE6]">
                  {registryRows.map((row) => (
                    <tr key={row.operationId} className="bg-white">
                      <td className="py-2.5 px-3 font-mono-tabular font-semibold text-[#3A3229]">
                        {row.operationId}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-[#2A241E]">{row.heirName}</td>
                      <td className="py-2.5 px-3 text-[#5C5349]">{row.source}</td>
                      <td className="py-2.5 px-3 text-right font-mono-tabular font-semibold text-[#6D28D9]">
                        {formatAmount(row.atAmount)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-tabular font-semibold text-[#D97706]">
                        {formatAmount(row.acAmount)}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`font-semibold ${
                            row.hasKyc ? 'text-emerald-700' : 'text-[#B57619]'
                          }`}
                        >
                          {row.hasKyc ? 'Пройден' : 'Не пройден'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        {row.payoutStatus === 'paid' && (
                          <span className="font-semibold text-emerald-700">
                            Выплачено на портфель наследника
                          </span>
                        )}
                        {row.payoutStatus === 'reserved_kyc' && (
                          <span className="font-semibold text-[#B57619]">
                            Зарезервировано до прохождения KYC
                          </span>
                        )}
                        {row.payoutStatus === 'pending_release' && (
                          <span className="text-[#6B6155]">
                            Ожидает завершения цикла / возврата
                          </span>
                        )}
                        {row.payoutStatus === 'blocked_before_verify' && (
                          <span className="text-[#8A7E6E]">
                            Ожидает VERIFIED_EVENT (перевод закрыт)
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Post-Receipt Heir Actions + Audit Trail */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Heir Post-Receipt Card */}
        <section className="bg-white border border-[#EAE6DF] rounded-2xl p-5 shadow-[0_1px_4px_rgba(42,36,30,0.04)] space-y-3">
          <div className="flex items-center gap-2.5 pb-2.5 border-b border-[#F2EEE6]">
            <div className="w-7 h-7 rounded-lg bg-[#FEF3C7] text-[#D97706] flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-[14.5px] font-bold text-[#2A241E]">
                Действия наследника после получения
              </h2>
              <p className="text-[11.5px] text-[#7A7065]">
                Активы поступают в собственный портфель наследника в ZION.CITY
              </p>
            </div>
          </div>

          <p className="text-[12.5px] text-[#3D352C] leading-relaxed">
            После зачисления ALTYN TOKEN (AT) и ALTYN COIN (AC) на верифицированный портфель
            наследник распоряжается ими самостоятельно по стандартным правилам платформы:
          </p>

          <ul className="space-y-1.5 text-[12px] text-[#52493F]">
            <li className="flex items-start gap-2">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
              <span>Хранение в собственном кошельке и использование в сервисах экосистемы.</span>
            </li>
            <li className="flex items-start gap-2">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
              <span>Продажа или конвертация активов через внутренние инструменты Exchange.</span>
            </li>
            <li className="flex items-start gap-2">
              <Landmark className="w-3.5 h-3.5 text-[#D97706] shrink-0 mt-0.5" />
              <span>
                Вывод на банковскую карту или счёт — при прохождении стандартных проверок KYC/AML и с учётом действующих лимитов и комиссий.
              </span>
            </li>
          </ul>
        </section>

        {/* Audit Trail Log */}
        <section className="bg-white border border-[#EAE6DF] rounded-2xl p-5 shadow-[0_1px_4px_rgba(42,36,30,0.04)] space-y-3">
          <div className="flex items-center gap-2.5 pb-2.5 border-b border-[#F2EEE6]">
            <div className="w-7 h-7 rounded-lg bg-[#F3EFE6] text-[#6B5E50] flex items-center justify-center shrink-0">
              <History className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-[14.5px] font-bold text-[#2A241E]">
                Журнал аудита (Audit Trail)
              </h2>
              <p className="text-[11.5px] text-[#7A7065]">
                Фиксация версий документа, смены статусов, отключения автопродления нод и ID выплат
              </p>
            </div>
          </div>

          <div className="max-h-[210px] overflow-y-auto divide-y divide-[#F2EEE6] pr-1">
            {auditLog.map((entry) => (
              <div key={entry.id} className="py-2 space-y-0.5 text-[12px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tabular font-bold text-[#9A5B0B] text-[11px]">
                    {entry.stage}
                  </span>
                  <span className="text-[11px] text-[#8A7E6E] tabular-nums">
                    {entry.timestamp}
                  </span>
                </div>
                <p className="text-[#2E2720]">{entry.action}</p>
                <p className="text-[11px] text-[#7A7065]">
                  Инициатор: {entry.actor}
                  {entry.operationId ? ` · ID: ${entry.operationId}` : ''}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
