import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
} from 'react-native';
import { colors } from '../../styles/theme';
import AppBackdrop from '../../components/AppBackdrop';

interface FAQItem {
  id: string;
  question: string;
  answer: string;
}

const FAQScreen: React.FC = () => {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const faqData: FAQItem[] = [
    {
      id: '1',
      question: 'What is PaySwift?',
      answer: 'PaySwift is a service that provides virtual phone numbers for SMS verification, allowing you to receive SMS messages online without using your personal phone number. This is useful for privacy, security, and accessing services that require phone verification.',
    },
    {
      id: '2',
      question: 'How do I purchase a virtual number?',
      answer: 'To purchase a virtual number, you need to: 1) Register and verify your account, 2) Add funds to your wallet, 3) Go to the Numbers section, 4) Select your desired country and service type, 5) Complete the purchase. The number will be activated immediately after payment.',
    },
    {
      id: '3',
      question: 'What countries are supported?',
      answer: 'We support virtual numbers from multiple countries including United States, United Kingdom, Canada, Australia, Germany, France, Italy, Spain, Netherlands, Sweden, and many more. The availability may vary based on current stock and service providers.',
    },
    {
      id: '4',
      question: 'How long do virtual numbers last?',
      answer: 'Virtual numbers typically last for a specific rental period (usually 1-30 days) depending on the service you choose. You can extend the rental period before it expires. Some numbers may have different expiration policies based on the country and service provider.',
    },
    {
      id: '5',
      question: 'Can I receive calls on virtual numbers?',
      answer: 'Yes, depending on the service type you select. We offer both SMS-only numbers and numbers that support voice calls. Voice-enabled numbers will have "Voice Call" listed in their service description.',
    },
    {
      id: '6',
      question: 'What payment methods are accepted?',
      answer: 'We accept various payment methods including Paystack, Flutterwave, PayPal, cryptocurrency (Bitcoin, Ethereum, etc.), and other local payment options depending on your region. All payments are processed securely through our payment partners.',
    },
    {
      id: '7',
      question: 'Is my data secure?',
      answer: 'Yes, we take security seriously. All data is encrypted, and we follow industry best practices for data protection. We do not share your personal information with third parties, and all SMS content is handled securely.',
    },
    {
      id: '8',
      question: 'Can I use virtual numbers for WhatsApp verification?',
      answer: 'Yes, we offer WhatsApp-compatible virtual numbers. Look for numbers with "WhatsApp" listed in their service type. Note that WhatsApp has strict verification policies, so success rates may vary.',
    },
    {
      id: '9',
      question: 'What if my virtual number expires?',
      answer: 'If your virtual number expires, you can no longer receive messages on it. You can purchase a new number or extend an existing one before it expires. Expired numbers cannot be reactivated.',
    },
    {
      id: '10',
      question: 'How do I contact support?',
      answer: 'You can contact our support team through the app by going to Profile > Support, or visit our website for additional contact options. We typically respond within 24 hours.',
    },
    {
      id: '11',
      question: 'Can I use multiple virtual numbers?',
      answer: 'Yes, you can purchase and manage multiple virtual numbers simultaneously. Each number operates independently, and you can monitor them all from your dashboard.',
    },
    {
      id: '12',
      question: 'What is the refund policy?',
      answer: 'Refunds are available within 24 hours of purchase if the number is not working properly. After 24 hours, numbers are considered used and are not eligible for refund. Contact support immediately if you experience issues.',
    },
  ];

  const toggleExpanded = (id: string) => {
    setExpandedId(expandedId === id ? null : id);
  };

  return (
    <SafeAreaView style={styles.container}>
      <AppBackdrop variant="form" />
      <ScrollView style={styles.scrollView}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Frequently Asked Questions</Text>
          <Text style={styles.subtitle}>
            Find answers to common questions about PaySwift services
          </Text>
        </View>

        {/* FAQ List */}
        <View style={styles.faqList}>
          {faqData.map((item) => (
            <View key={item.id} style={styles.faqItem}>
              <TouchableOpacity
                style={styles.questionContainer}
                onPress={() => toggleExpanded(item.id)}
              >
                <Text style={styles.question}>{item.question}</Text>
                <Text style={styles.expandIcon}>
                  {expandedId === item.id ? '−' : '+'}
                </Text>
              </TouchableOpacity>

              {expandedId === item.id && (
                <View style={styles.answerContainer}>
                  <Text style={styles.answer}>{item.answer}</Text>
                </View>
              )}
            </View>
          ))}
        </View>

        {/* Contact Support */}
        <View style={styles.contactSection}>
          <Text style={styles.contactTitle}>Still have questions?</Text>
          <Text style={styles.contactText}>
            Can't find the answer you're looking for? Our support team is here to help.
          </Text>
          <TouchableOpacity style={styles.contactButton}>
            <Text style={styles.contactButtonText}>Contact Support</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  scrollView: {
    flex: 1,
  },
  header: {
    backgroundColor: colors.tnxCard,
    padding: 20,
    alignItems: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.primary,
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: colors.tnxMuted,
    textAlign: 'center',
    lineHeight: 22,
  },
  faqList: {
    padding: 20,
  },
  faqItem: {
    backgroundColor: colors.tnxCard,
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  questionContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
  },
  question: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    flex: 1,
    marginRight: 16,
  },
  expandIcon: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.primary,
  },
  answerContainer: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    borderTopWidth: 1,
    borderTopColor: colors.surfaceContainerLow,
  },
  answer: {
    fontSize: 14,
    color: colors.tnxMuted,
    lineHeight: 20,
  },
  contactSection: {
    backgroundColor: colors.tnxCard,
    margin: 20,
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
  },
  contactTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.primary,
    marginBottom: 8,
  },
  contactText: {
    fontSize: 14,
    color: colors.tnxMuted,
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 20,
  },
  contactButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  contactButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default FAQScreen;
