<script lang="ts" generics="Option extends number | string">
  /** A row of radio buttons. Options are usually numbers; `optionLabel` names any that aren't (such as "off"). */
  let {title,description,options,value=$bindable(),optionLabel=String,isDisabled=()=>false}:{
    title:string;description:string;options:readonly Option[];value:Option;optionLabel?:(option:Option)=>string;
    isDisabled?:(option:Option)=>boolean
  }=$props();
  const id=$props.id();
</script>
<section class="number-setting" aria-labelledby={`${id}-title`}>
  <h2 id={`${id}-title`}>{title}</h2>
  <p id={`${id}-description`}>{description}</p>
  <div class="number-radio-options" role="radiogroup" aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`}>
    {#each options as option}
      <label class="number-radio" class:selected={value===option}>
        <input type="radio" name={id} value={option} bind:group={value} disabled={isDisabled(option)}/>
        <span>{optionLabel(option)}</span>
      </label>
    {/each}
  </div>
</section>
