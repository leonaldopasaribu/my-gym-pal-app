#### Test Naming

- Use `should` for test names
- Be descriptive about the expected behavior
- Follow the pattern: `should [expected behavior] when [condition]`

### AAA Pattern for All Tests

All tests must follow the **Arrange, Act, Assert** pattern for clarity and maintainability:

```typescript
it('should handle payment method selection', async () => {
    // ARRANGE - Set up test data and component state
    const handlePaymentMethod = jest.fn();
    await render(PaymentComponent, {
        componentInputs: {
            onPaymentMethod: { emit: handlePaymentMethod } as any,
        },
    });

    // ACT - Execute the behavior being tested
    const paymentButton = screen.getByRole('button', { name: /select payment/i });
    await userEvent.click(paymentButton);

    // ASSERT - Verify the expected outcome
    expect(handlePaymentMethod).toHaveBeenCalledWith('method-123');
});

without comment  // ARRANGE, // ACT , // ASSERT
```

**AAA Guidelines:**

- **Arrange**: Set up component, mock data, service spies, and initial state
- **Act**: Trigger user interaction or call the method being tested (single action)
- **Assert**: Verify the expected behavior occurred (multiple assertions OK)
- **Separation**: Use blank lines or comments to clearly separate each phase