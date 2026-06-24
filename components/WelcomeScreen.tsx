import React from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

type Chip = { label: string; text: string };

type Props = {
  onChip: (text: string) => void;
  onRefresh?: () => void;
  userName?: string;
  recentApps?: string[];
  dark?: boolean;
};

const POPULAR_LAUNCHES: Chip[] = [
  { label: 'Recommend a BioNeMo workflow', text: 'Recommend a BioNeMo workflow' },
  { label: 'Launch a SageMaker notebook', text: 'Launch a SageMaker notebook' },
  { label: 'Launch a RELION cluster', text: 'Launch a RELION cluster' },
  { label: 'Stop my RDS instance', text: 'Stop my RDS instance' },
  { label: 'How many instances do I have?', text: 'How many instances do I have?' },
];

export default function WelcomeScreen({ onChip, userName }: Props) {
  return (
    <View style={styles.outer}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.assistantRow}>
          <View style={styles.avatar}>
            <Image
              source={require('../assets/images/clovertexFlower.png')}
              style={styles.avatarLogo}
              resizeMode="cover"
            />
          </View>

          <View style={styles.assistantCard}>
            <Text style={styles.introText}>
              Hi{userName ? `, ${userName}` : ''}, I'm{' '}
              <Text style={styles.bold}>Clovertex Numen Assistant.</Text> Here's what I can do:
            </Text>

            <Text style={styles.paragraph}>
              <Text style={styles.bold}>Launch</Text> scientific computing resources — just
              describe what you need
            </Text>

            <Text style={styles.paragraph}>
              <Text style={styles.bold}>Stop / Start</Text> instances, RDS databases, and Redshift
              clusters
            </Text>

            <Text style={styles.paragraph}>
              <Text style={styles.bold}>Terminate</Text> idle resources to save cost
            </Text>

            <Text style={styles.paragraph}>
              <Text style={styles.bold}>Tag resources</Text> with Project, CostCenter, or Team
              labels
            </Text>

            <Text style={styles.paragraph}>
              <Text style={styles.bold}>Check</Text> reserved capacity before launching
            </Text>

            <Text style={styles.paragraph}>
              <Text style={styles.bold}>Monitor</Text> your budget and consumption in real time
            </Text>

            <Text style={styles.paragraph}>
              <Text style={styles.bold}>RELION job status</Text> — ask if your cryo-EM jobs are
              running
            </Text>

            <Text style={styles.paragraph}>
              <Text style={styles.bold}>Available resource types:</Text>
              {'\n'}BioNeMo AI Drug Discovery — ESM-2, Geneformer, Evo2, MolMIM/MegaMolBART,
              DiffDock
              {'\n\n'}HPC Clusters — RELION, cryoSPARC, GROMACS, AlphaFold, JupyterHub
              {'\n\n'}Windows Workstations — Warp'M
              {'\n\n'}ML Notebooks — SageMaker
              {'\n\n'}Databases — Amazon RDS & Redshift
            </Text>

            <Text style={styles.paragraph}>What would you like to do?</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>POPULAR LAUNCHES</Text>

          <View style={styles.chipGrid}>
            {POPULAR_LAUNCHES.map((chip) => (
              <TouchableOpacity
                key={chip.label}
                style={styles.chip}
                activeOpacity={0.85}
                onPress={() => onChip(chip.text)}
              >
                <Text style={styles.chipText}>{chip.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    flex: 1,
    backgroundColor: '#F3F7FA',
  },

  scroll: {
    flex: 1,
  },

  scrollContent: {
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 18,
  },

  assistantRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },

  assistantCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D7E5F2',
    borderRadius: 16,
    padding: 14,
  },

  avatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D7E5F2',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    marginBottom: 4,
  },

  avatarLogo: {
    width: 28,
    height: 28,
  },

  introText: {
    fontSize: 14,
    lineHeight: 21,
    color: '#001A4D',
    fontWeight: '500',
  },

  bold: {
    fontWeight: '800',
    color: '#001A4D',
  },

  paragraph: {
    marginTop: 18,
    fontSize: 14,
    lineHeight: 22,
    color: '#001A4D',
    fontWeight: '500',
  },

  section: {
    marginTop: 14,
  },

  sectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#9AAED0',
    letterSpacing: 1,
    marginBottom: 10,
  },

  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },

  chip: {
    borderWidth: 1,
    borderColor: '#BFD4F3',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingVertical: 11,
    paddingHorizontal: 14,
    maxWidth: '48%',
    minHeight: 46,
    justifyContent: 'center',
  },

  chipText: {
    color: '#0046B8',
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '800',
  },
});