import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

type CostInfo = { instance_hourly?: number; storage_monthly?: number; note?: string };

type Props = {
  payload: Record<string, any>;
  schema?: any;
  cost?: CostInfo | null;
  disabled?: boolean;
  onPayloadChange?: (updated: Record<string, any>) => void;
  onConfirm?: () => void;
  onCancel?: () => void;
  onEditRequest?: (text: string, payload: Record<string, any>) => void;
};

type ChipGroup = {
  label: string;
  field: string;
  options: string[];
  selected: string;
  multi?: boolean;
};

const PRIMARY = '#1D52B8';
const PRIMARY_DARK = '#1345A0';
const TEXT = '#1A2D60';
const MUTED = '#6B7280';
const DIM = '#9CA3AF';
const BORDER = '#D4E4F4';
const BORDER_INPUT = '#C4D4EE';
const CARD_BG = '#FFFFFF';
const PANEL_BG = '#F6F9FD';

const SM_INSTANCES = [
  'ml.t3.medium (2 vCPU / 4 GB)',
  'ml.t3.xlarge (4 vCPU / 16 GB)',
  'ml.t3.2xlarge (8 vCPU / 32 GB)',
  'ml.m5.xlarge (4 vCPU / 16 GB)',
  'ml.m5.2xlarge (8 vCPU / 32 GB)',
  'ml.g4dn.xlarge (4 vCPU / 16 GB / 1 GPU)',
  'ml.p3.2xlarge (8 vCPU / 61 GB / 1 V100)',
  'ml.p3.8xlarge (32 vCPU / 244 GB / 4 V100)',
];

const CPU_INSTANCES = [
  'c5.xlarge (4 vCPU / 8 GB)',
  'c5.2xlarge (8 vCPU / 16 GB)',
  'c5.4xlarge (16 vCPU / 32 GB)',
  'c5.9xlarge (36 vCPU / 72 GB)',
  'c5.18xlarge (72 vCPU / 144 GB)',
  'm5.xlarge (4 vCPU / 16 GB)',
  'm5.2xlarge (8 vCPU / 32 GB)',
  'm5.4xlarge (16 vCPU / 64 GB)',
];

const GPU_INSTANCES = [
  'g4dn.xlarge (4 vCPU / 16 GB / 1 GPU)',
  'g4dn.2xlarge (8 vCPU / 32 GB / 1 GPU)',
  'g4dn.4xlarge (16 vCPU / 64 GB / 1 GPU)',
  'p3.2xlarge (8 vCPU / 61 GB / 1 V100)',
  'p3.8xlarge (32 vCPU / 244 GB / 4 V100)',
  'p3.16xlarge (64 vCPU / 488 GB / 8 V100)',
  'p4d.24xlarge (96 vCPU / 1152 GB / 8 A100)',
];

const GENERAL_INSTANCES = [
  't3.large (2 vCPU / 8 GB)',
  't3.xlarge (4 vCPU / 16 GB)',
  't3.2xlarge (8 vCPU / 32 GB)',
  'm5.xlarge (4 vCPU / 16 GB)',
  'm5.2xlarge (8 vCPU / 32 GB)',
  'm5.4xlarge (16 vCPU / 64 GB)',
  'c5.xlarge (4 vCPU / 8 GB)',
  'c5.2xlarge (8 vCPU / 16 GB)',
  'c5.4xlarge (16 vCPU / 32 GB)',
];

const RELION_GPU_INSTANCES = [
  'g5.xlarge ($1.006/hr)',
  'g5.2xlarge ($1.212/hr)',
  'g5.4xlarge ($1.624/hr)',
  'g4dn.xlarge ($0.526/hr)',
];

const RELION_CPU_INSTANCES = [
  'c6i.large ($0.085/hr)',
  'c6i.xlarge ($0.17/hr)',
  'c6i.2xlarge ($0.34/hr)',
  'c6i.4xlarge ($0.68/hr)',
  'm6i.xlarge ($0.192/hr)',
  'm6i.2xlarge ($0.384/hr)',
];

const RELION_ALL = [...RELION_GPU_INSTANCES, ...RELION_CPU_INSTANCES];
const HPC_ALL = [...CPU_INSTANCES, ...GPU_INSTANCES];

const OS_LABEL: Record<string, string> = {
  alinux2: 'Amazon Linux 2',
  alinux: 'Amazon Linux',
  ubuntu2004: 'Ubuntu 20.04',
  ubuntu1804: 'Ubuntu 18.04',
  centos7: 'CentOS 7',
  windows2019: 'Windows Server 2019',
  windows2022: 'Windows Server 2022',
};

const OS_VALUE: Record<string, string> = {
  'Amazon Linux 2': 'alinux2',
  'Amazon Linux': 'alinux',
  'Ubuntu 20.04': 'ubuntu2004',
  'Ubuntu 18.04': 'ubuntu1804',
  'CentOS 7': 'centos7',
  'Windows Server 2019': 'windows2019',
  'Windows Server 2022': 'windows2022',
};

const LINUX_OS = ['Amazon Linux 2', 'Ubuntu 20.04', 'Ubuntu 18.04', 'CentOS 7'];
const WIN_OS = ['Windows Server 2019', 'Windows Server 2022'];
const DATA_SOURCES = ['Home', 'Projects', 'Shared', 'S3', 'FSx'];
const STORAGE_OPTIONS = ['50 GB', '100 GB', '200 GB', '500 GB', '1 TB', '2 TB'];
const TIMEOUT_OPTIONS = ['30 min', '60 min', '90 min', 'None (keep running)'];
const NODE_OPTIONS = ['1 node', '2 nodes', '4 nodes', '8 nodes', '16 nodes', '32 nodes'];

function bareCode(value: string): string {
  return String(value || '').split(' ')[0];
}

function specForCode(code: string, options: string[]): string {
  return options.find((o) => bareCode(o) === code) ?? code;
}

function getAppCfg(payload: any) {
  const appName = String(payload?.applicationName ?? '').toLowerCase().replace(/\s+/g, '-');
  const ct = String(payload?.clusterType ?? '').toLowerCase();

  if (appName.includes('sagemaker') || ct === 'sagemaker') {
    return {
      osOptions: ['Amazon Linux 2'],
      instances: SM_INSTANCES,
      clusterTypes: ['SAGEMAKER'],
      showCompute: false,
    };
  }

  if (appName.includes('relion')) {
    return {
      osOptions: ['Amazon Linux 2'],
      instances: RELION_ALL,
      clusterTypes: ['SINGLE', 'PARALLEL'],
      computeInstances: RELION_ALL,
      showCompute: true,
    };
  }

  if (appName.includes('cryosparc')) {
    return {
      osOptions: ['Amazon Linux 2'],
      instances: RELION_GPU_INSTANCES,
      clusterTypes: ['PARALLEL', 'SINGLE'],
      computeInstances: RELION_GPU_INSTANCES,
      showCompute: true,
    };
  }

  if (appName.includes('gromacs') || appName.includes('alphafold')) {
    return {
      osOptions: ['Amazon Linux 2'],
      instances: HPC_ALL,
      clusterTypes: ['PARALLEL', 'SINGLE'],
      computeInstances: HPC_ALL,
      showCompute: true,
    };
  }

  if (ct === 'rds' || appName.includes('rds')) {
    return {
      osOptions: [],
      instances: [],
      clusterTypes: ['RDS'],
      showCompute: false,
      extraChips: [
        {
          label: 'DB Engine',
          field: 'databaseConfig.engine',
          options: ['mysql', 'postgres', 'mariadb', 'oracle-se2', 'sqlserver-ex'],
        },
        {
          label: 'Instance Class',
          field: 'databaseConfig.dbInstanceClass',
          options: [
            'db.t3.micro (2 vCPU / 1 GB)',
            'db.t3.small (2 vCPU / 2 GB)',
            'db.t3.medium (2 vCPU / 4 GB)',
            'db.m5.large (2 vCPU / 8 GB)',
            'db.m5.xlarge (4 vCPU / 16 GB)',
            'db.r5.large (2 vCPU / 16 GB)',
          ],
        },
        {
          label: 'Storage',
          field: 'databaseConfig.allocatedStorage',
          options: ['20 GB', '50 GB', '100 GB', '200 GB', '500 GB', '1000 GB'],
        },
        {
          label: 'Multi-AZ',
          field: 'databaseConfig.multiAZ',
          options: ['No', 'Yes'],
        },
      ],
    };
  }

  if (ct === 'redshift' || appName.includes('redshift')) {
    return {
      osOptions: [],
      instances: [],
      clusterTypes: ['REDSHIFT'],
      showCompute: false,
      extraChips: [
        {
          label: 'Node Type',
          field: 'databaseConfig.nodeType',
          options: ['ra3.large ($0.26/node)', 'ra3.xlplus ($1.09/node)', 'ra3.4xlarge ($3.26/node)'],
        },
        {
          label: 'Cluster Type',
          field: 'databaseConfig.clusterType',
          options: ['single-node', 'multi-node'],
        },
        {
          label: 'Cluster Nodes',
          field: 'databaseConfig.numberOfNodes',
          options: NODE_OPTIONS,
        },
      ],
    };
  }

  const osRaw = String(payload?.os ?? '').toLowerCase();
  if (osRaw.includes('windows')) {
    return {
      osOptions: WIN_OS,
      instances: GENERAL_INSTANCES,
      clusterTypes: ['SINGLE'],
      showCompute: false,
    };
  }

  return {
    osOptions: LINUX_OS,
    instances: GENERAL_INSTANCES,
    clusterTypes: ['SINGLE', 'PARALLEL'],
    computeInstances: HPC_ALL,
    showCompute: true,
  };
}

function buildChipGroups(payload: any): { badge: string; os: string; groups: ChipGroup[] } {
  const cfg: any = getAppCfg(payload);
  const ct = payload?.clusterType || cfg.clusterTypes?.[0] || '';
  const badge = ct || payload?.applicationName || 'Resource';
  const osRaw = payload?.os || 'alinux2';
  const os = OS_LABEL[osRaw] || osRaw || 'Amazon Linux 2';

  const groups: ChipGroup[] = [];

  if (cfg.osOptions?.length) {
    groups.push({
      label: 'Operating System',
      field: 'os',
      options: cfg.osOptions,
      selected: os,
    });
  }

  const rawCode = payload?.nodes?.[0]?.code || payload?.instanceType || payload?.instanceTypeName || '';

  if (cfg.instances?.length) {
    groups.push({
      label: cfg.showCompute ? 'Head Node Type' : 'Instance Type',
      field: 'nodes[0].code',
      options: cfg.instances,
      selected: rawCode ? specForCode(rawCode, cfg.instances) : cfg.instances[0],
    });
  }

  if (cfg.clusterTypes?.length) {
    groups.push({
      label: 'Cluster Type',
      field: 'clusterType',
      options: cfg.clusterTypes,
      selected: ct || cfg.clusterTypes[0],
    });
  }

  if (cfg.showCompute) {
    const computeOpts = cfg.computeInstances ?? cfg.instances;
    const computeCode = payload?.nodeGroups?.[0]?.code ?? payload?.nodes?.[1]?.code ?? rawCode;

    groups.push({
      label: 'Compute Node Type',
      field: 'nodeGroups[0].code',
      options: computeOpts,
      selected: computeCode ? specForCode(computeCode, computeOpts) : computeOpts[0],
    });

    const nodeCount = payload?.nodeGroups?.[0]?.count ?? 2;
    groups.push({
      label: 'Compute Nodes',
      field: 'nodeGroups[0].count',
      options: NODE_OPTIONS,
      selected: `${nodeCount} node${nodeCount === 1 ? '' : 's'}`,
    });
  }

  if (!String(ct).toLowerCase().includes('rds') && !String(ct).toLowerCase().includes('redshift')) {
    const currentSources = Array.isArray(payload?.dataSources) ? payload.dataSources : ['Home'];
    groups.push({
      label: 'Data Sources',
      field: 'dataSources',
      options: DATA_SOURCES,
      selected: currentSources.join(','),
      multi: true,
    });

    const volSize = payload?.volumes?.[0]?.size ? `${payload.volumes[0].size} GB` : '100 GB';
    groups.push({
      label: 'Storage',
      field: 'volumes[0].size',
      options: STORAGE_OPTIONS,
      selected: volSize,
    });

    const timeoutVal = payload?.idleTimeout?.value ?? payload?.idleTimeoutMinutes ?? 0;
    groups.push({
      label: 'Idle Timeout',
      field: 'idleTimeout.value',
      options: TIMEOUT_OPTIONS,
      selected: !timeoutVal ? 'None (keep running)' : `${timeoutVal} min`,
    });
  }

  if (cfg.extraChips?.length) {
    for (const ec of cfg.extraChips) {
      const parts = ec.field.split('.');
      let cur = payload;
      for (const p of parts) cur = cur?.[p];

      const curStr = cur !== undefined && cur !== null ? String(cur) : '';
      const matched = ec.options.find((o: string) => bareCode(o) === curStr || o === curStr) ?? ec.options[0];

      groups.push({
        label: ec.label,
        field: ec.field,
        options: ec.options,
        selected: matched,
      });
    }
  }

  return { badge, os, groups };
}

function applyChip(payload: any, field: string, value: string, prevSelected?: string): any {
  const p = JSON.parse(JSON.stringify(payload || {}));

  if (field === 'os') {
    p.os = OS_VALUE[value] ?? value;
  } else if (field === 'nodes[0].code') {
    const code = bareCode(value);
    if (!p.nodes) p.nodes = [{}];
    p.nodes[0] = { ...p.nodes[0], code };
  } else if (field === 'nodeGroups[0].code') {
    const code = bareCode(value);
    if (!p.nodeGroups) p.nodeGroups = [{}];
    p.nodeGroups[0] = { ...p.nodeGroups[0], code };
  } else if (field === 'nodeGroups[0].count') {
    const n = parseInt(value, 10) || 1;
    if (!p.nodeGroups) p.nodeGroups = [{}];
    p.nodeGroups[0] = { ...p.nodeGroups[0], count: n };
  } else if (field === 'clusterType') {
    p.clusterType = value;
  } else if (field === 'dataSources') {
    const current = (prevSelected ?? '').split(',').map((s) => s.trim()).filter(Boolean);
    const idx = current.indexOf(value);

    if (idx === -1) current.push(value);
    else if (current.length > 1) current.splice(idx, 1);

    p.dataSources = current;
  } else if (field === 'volumes[0].size') {
    const number = parseInt(value, 10);
    const size = value.includes('TB') ? number * 1024 : number;
    if (!p.volumes) p.volumes = [{}];
    p.volumes[0] = { ...p.volumes[0], size, sizeUnit: 'GB' };
  } else if (field === 'idleTimeout.value') {
    const mins = value === 'None (keep running)' ? 0 : parseInt(value, 10);
    p.idleTimeout = { ...(p.idleTimeout ?? {}), value: mins, unit: 'MINUTES', behaviour: 'STOP' };
  } else {
    const parts = field.split('.');
    if (parts.length === 2) {
      if (!p[parts[0]]) p[parts[0]] = {};
      p[parts[0]][parts[1]] = bareCode(value);
    } else {
      p[field] = bareCode(value);
    }
  }

  return p;
}

export default function LaunchConfirmCard({
  payload,
  cost,
  disabled,
  onPayloadChange,
  onConfirm,
  onCancel,
  onEditRequest,
}: Props) {
  const [copied, setCopied] = useState(false);
  const [editText, setEditText] = useState('');

  const card = useMemo(() => buildChipGroups(payload), [payload]);

  const handleCopy = () => {
    setCopied(true);
    Alert.alert('Launch JSON', JSON.stringify(payload, null, 2));
    setTimeout(() => setCopied(false), 1500);
  };

  const handleChip = (group: ChipGroup, option: string) => {
    const nextPayload = applyChip(payload, group.field, option, group.selected);
    onPayloadChange?.(nextPayload);
  };

  const handleEditSend = () => {
    const text = editText.trim();
    if (!text) return;

    onEditRequest?.(text, payload);
    setEditText('');
  };

  return (
    <View style={[styles.card, disabled && styles.disabled]}>
      <View style={styles.cardHeader}>
        <View style={styles.cardHeaderLeft}>
          <Text style={styles.cardTitle}>Launch Configuration</Text>

          {card.badge ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{String(card.badge).toUpperCase()}</Text>
            </View>
          ) : null}

          {card.os ? (
            <View style={styles.osTag}>
              <Text style={styles.osTagText}>{card.os}</Text>
            </View>
          ) : null}
        </View>

        <TouchableOpacity style={[styles.copyBtn, copied && styles.copyBtnDone]} onPress={handleCopy}>
          <Text style={[styles.copyText, copied && styles.copyTextDone]}>
            {copied ? 'Copied' : 'Copy JSON'}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.cardBody}
        contentContainerStyle={styles.cardBodyContent}
        nestedScrollEnabled
        showsVerticalScrollIndicator
      >
        {card.groups.map((group) => {
          const selectedSet = group.multi
            ? new Set(group.selected.split(',').map((s) => s.trim()).filter(Boolean))
            : null;

          return (
            <View key={group.field} style={styles.chipGroup}>
              <Text style={styles.chipGroupLabel}>
                {group.label}
                {group.multi ? <Text style={styles.multiText}> (select multiple)</Text> : null}
              </Text>

              <View style={styles.chipRow}>
                {group.options.map((option) => {
                  const selected = group.multi ? selectedSet!.has(option) : group.selected === option;

                  return (
                    <TouchableOpacity
                      key={`${group.field}-${option}`}
                      style={[styles.chip, selected && styles.chipSelected]}
                      activeOpacity={0.85}
                      disabled={disabled}
                      onPress={() => handleChip(group, option)}
                    >
                      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                        {option}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          );
        })}

        {cost?.note ? (
          <View style={styles.costBox}>
            <Text style={styles.costText}>💰 {cost.note}</Text>
          </View>
        ) : null}
      </ScrollView>

      <View style={styles.editRow}>
        <Text style={styles.editLabel}>Editing config —</Text>

        <TextInput
          value={editText}
          onChangeText={setEditText}
          placeholder="describe any changes..."
          placeholderTextColor="#9CA3AF"
          style={styles.editInput}
          editable={!disabled}
          onSubmitEditing={handleEditSend}
          returnKeyType="send"
        />

        <TouchableOpacity
          style={[styles.editSend, !editText.trim() && styles.editSendDisabled]}
          onPress={handleEditSend}
          disabled={!editText.trim() || disabled}
          activeOpacity={0.85}
        >
          <Ionicons name="send" size={13} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.confirmBtn, disabled && styles.confirmDisabled]}
          onPress={onConfirm}
          disabled={disabled}
          activeOpacity={0.88}
        >
          <Text style={styles.confirmText}>{disabled ? 'Provisioning on AWS…' : 'Confirm Launch'}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.cancelBtn}
          onPress={onCancel}
          disabled={disabled}
          activeOpacity={0.85}
        >
          <Text style={styles.cancelText}>Cancel</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 14,
    marginTop: 8,
    marginBottom: 10,
    backgroundColor: CARD_BG,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: '#1345A0',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },

  disabled: {
    opacity: 0.65,
  },

  cardHeader: {
    backgroundColor: PANEL_BG,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },

  cardHeaderLeft: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 7,
  },

  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: TEXT,
  },

  badge: {
    backgroundColor: '#EEF4FF',
    borderColor: '#C4D4F8',
    borderWidth: 1,
    borderRadius: 7,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },

  badgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: PRIMARY,
  },

  osTag: {
    backgroundColor: '#FFFFFF',
    borderColor: BORDER,
    borderWidth: 1,
    borderRadius: 7,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },

  osTagText: {
    fontSize: 12,
    color: MUTED,
    fontWeight: '600',
  },

  copyBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 7,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },

  copyBtnDone: {
    borderColor: '#BBF7D0',
    backgroundColor: '#F0FDF4',
  },

  copyText: {
    fontSize: 12,
    color: MUTED,
    fontWeight: '700',
  },

  copyTextDone: {
    color: '#16A34A',
  },

  cardBody: {
    maxHeight: 370,
  },

  cardBodyContent: {
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 14,
  },

  chipGroup: {
    marginBottom: 1,
  },

  chipGroupLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: MUTED,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    marginBottom: 8,
  },

  multiText: {
    fontWeight: '500',
    letterSpacing: 0,
    textTransform: 'none',
  },

  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },

  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: BORDER_INPUT,
    backgroundColor: '#FFFFFF',
  },

  chipSelected: {
    backgroundColor: PRIMARY,
    borderColor: PRIMARY,
  },

  chipText: {
    color: MUTED,
    fontSize: 13,
    fontWeight: '700',
  },

  chipTextSelected: {
    color: '#FFFFFF',
  },

  costBox: {
    backgroundColor: '#EEF4FF',
    borderWidth: 1,
    borderColor: '#C4D4F8',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },

  costText: {
    color: TEXT,
    fontSize: 12,
    fontWeight: '700',
  },

  editRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: BORDER,
    backgroundColor: PANEL_BG,
  },

  editLabel: {
    fontSize: 12,
    color: DIM,
    fontWeight: '600',
  },

  editInput: {
    flex: 1,
    height: 34,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: BORDER_INPUT,
    borderRadius: 9,
    paddingHorizontal: 10,
    color: TEXT,
    fontSize: 13,
    fontWeight: '500',
  },

  editSend: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: PRIMARY,
  },

  editSendDisabled: {
    backgroundColor: '#C4D4EE',
  },

  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderTopWidth: 1,
    borderTopColor: BORDER,
    backgroundColor: PANEL_BG,
  },

  confirmBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    backgroundColor: PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
  },

  confirmDisabled: {
    backgroundColor: PRIMARY_DARK,
  },

  confirmText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },

  cancelBtn: {
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },

  cancelText: {
    color: MUTED,
    fontSize: 14,
    fontWeight: '700',
  },
});