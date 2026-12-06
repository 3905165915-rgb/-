export async function chooseOption(combobox, label) {
  await combobox.click()
  await combobox.page().getByRole('option', {
    name: label,
    exact: typeof label === 'string',
  }).click()
}
